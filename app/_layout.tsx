import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import * as SplashScreen from "expo-splash-screen";
import { Stack, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef } from "react";
import { Platform, View } from "react-native";
import "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { QueryClientProvider } from "@tanstack/react-query";
import {
  AppContextProvider,
  useAppContext,
} from "@/contexts/AppContext";
import { Colors } from "@/constants/Colors";
import { useColorScheme } from "@/hooks/useColorScheme";
import { setupAxiosInterceptors } from "@/lib/api";
import { getToken, getUser, isAuthed } from "@/lib/auth";
import queryClient from "@/lib/queryClient";
import {
  busyCall,
  emitBusyMissedCall,
  getActiveCallId,
  recordCallEvent,
  subscribeToIncomingCalls,
} from "@/lib/intercom";
import {
  configureNotificationHandler,
  createNotificationChannel,
  HANDLED_NOTIFICATION_ROUTES,
  isActionableNotificationResponse,
  registerForPushNotifications,
} from "@/lib/notifications";

// Shared dedup set across Supabase Realtime & FCM push listeners so the same callId
// never pushes /intercom/call twice even across a single render frame.
const handledIntercomCallIds = new Set<string>();

/**
 * Handles the global incoming-call Supabase subscription.
 * Must live INSIDE AppContextProvider so useAppContext() works and the
 * subscription is re-established whenever the user logs in or changes.
 */
function IntercomSubscription() {
  const { user } = useAppContext();
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!user?.id) return;
    const unsub = subscribeToIncomingCalls(user.id, (payload) => {
      if (!payload?.callId || handledIntercomCallIds.has(payload.callId)) {
        return;
      }
      const activeCallId = getActiveCallId();
      if (activeCallId === payload.callId) {
        handledIntercomCallIds.add(payload.callId);
        return;
      }
      if (
        (pathnameRef.current?.includes("intercom/call") || activeCallId) &&
        activeCallId !== payload.callId
      ) {
        handledIntercomCallIds.add(payload.callId);
        busyCall(payload, user.id).catch(() => {});
        recordCallEvent({
          callId: payload.callId,
          callType: payload.callType,
          callerId: payload.callerId,
          receiverId: user.id,
          status: "BUSY",
        });
        emitBusyMissedCall(payload.callerName || "Someone");
        return;
      }
      handledIntercomCallIds.add(payload.callId);
      router.push({
        pathname: "/intercom/call",
        params: {
          mode: "incoming",
          callId: payload.callId,
          callType: payload.callType,
          peerId: payload.callerId,
          peerName: payload.callerName,
          peerUnit: payload.callerUnit ?? "",
          peerBlock: payload.callerBlock ?? "",
          sentAt: String(Date.now()),
        },
      });
    });
    return unsub;
  }, [user?.id]);

  return null;
}

// Keep native splash visible until fonts load and root view lays out
SplashScreen.preventAutoHideAsync().catch(() => {});

// Configure foreground notification behaviour once at the module level
configureNotificationHandler();
// Create the Android notification channel at raw startup, before any JWT is
// available, so Android never silently discards notifications due to a missing channel.
createNotificationChannel().catch(() => {});

// Theme objects defined outside the component — no re-creation on every render
const LightNavTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.light.tint,
    background: Colors.light.background,
    card: Colors.light.surface,
    text: Colors.light.text,
    border: Colors.light.border,
  },
} as const;

const DarkNavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.dark.tint,
    background: Colors.dark.background,
    card: Colors.dark.surface,
    border: Colors.dark.border,
    text: Colors.dark.text,
  },
} as const;

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const notificationListener = useRef<
    Notifications.EventSubscription | undefined
  >(undefined);
  const responseListener = useRef<Notifications.EventSubscription | undefined>(
    undefined,
  );

  // Keep pathname ref current so the subscription closure always reads the latest route
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  // Set up global 401 axios interceptor once
  useEffect(() => {
    setupAxiosInterceptors();
  }, []);

  // Re-register push token on every app cold-start so a stale DB token is refreshed
  useEffect(() => {
    getToken().then((t) => {
      if (t) registerForPushNotifications(t).catch(() => {});
    });
  }, []);

  const lastResponseHandledRef = useRef(false);

  const [loaded, fontError] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });
  const fontsReady = loaded || !!fontError;

  const onRootLayout = useCallback(() => {
    if (fontsReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsReady]);

  // Shared handler so the same navigation logic runs for both:
  //   (a) background/foreground notification taps  → addNotificationResponseReceivedListener
  //   (b) killed-app launches via notification tap → getLastNotificationResponseAsync
  const handleNotificationResponse = useCallback(
    (data: Record<string, string>, actionIdentifier?: string) => {
      if (!data?.type) return;

      const staticRoute = HANDLED_NOTIFICATION_ROUTES[data.type];
      if (staticRoute) {
        router.push(staticRoute as any);
        return;
      }

      if (data.type === "INTERCOM_CALL") {
        if (actionIdentifier === "DECLINE") {
          Notifications.dismissAllNotificationsAsync().catch(() => {});
          if (data.callId && data.callerId) {
            recordCallEvent({
              callId: data.callId,
              callType: (data.callType as any) ?? "R2G",
              callerId: data.callerId,
              status: "REJECTED",
            });
          }
          return;
        }
        const sentAt = data.sentAt ? Number(data.sentAt) : 0;
        if (sentAt > 0 && Date.now() - sentAt > 45_000) {
          return;
        }
        if (
          data.callId &&
          data.callerId &&
          !handledIntercomCallIds.has(data.callId)
        ) {
          const activeCallId = getActiveCallId();
          if (activeCallId === data.callId) {
            handledIntercomCallIds.add(data.callId);
            return;
          }
          if (
            (pathnameRef.current?.includes("intercom/call") || activeCallId) &&
            activeCallId !== data.callId
          ) {
            handledIntercomCallIds.add(data.callId);
            busyCall({
              callId: data.callId,
              callType: (data.callType as any) ?? "R2G",
              callerId: data.callerId,
              callerName: data.callerName ?? "Unknown",
              receiverId: "",
            }).catch(() => {});
            emitBusyMissedCall(data.callerName || "Someone");
            return;
          }
          handledIntercomCallIds.add(data.callId);
          router.push({
            pathname: "/intercom/call",
            params: {
              mode: "incoming",
              callId: data.callId,
              callType: data.callType ?? "R2G",
              peerId: data.callerId,
              peerName: data.callerName ?? "Unknown",
              peerUnit: data.callerUnit ?? "",
              peerBlock: data.callerBlock ?? "",
              sentAt: data.sentAt ?? String(Date.now()),
              ...(actionIdentifier === "ANSWER" ? { autoAccept: "1" } : {}),
            },
          });
        }
      }
    },
    [],
  );

  // Handle the notification that LAUNCHED the app from a killed state,
  // only after fonts are loaded so the Stack navigator is mounted.
  useEffect(() => {
    if (!fontsReady || lastResponseHandledRef.current) return;
    lastResponseHandledRef.current = true;
    Notifications.getLastNotificationResponseAsync()
      .then(async (response) => {
        if (!response) return;
        const data = response.notification.request.content.data as Record<
          string,
          string
        >;
        const actionIdentifier = response.actionIdentifier;

        // Always clear so stale/OEM Intent extras are never re-consumed
        Notifications.clearLastNotificationResponseAsync().catch(() => {});

        if (!isActionableNotificationResponse(data, actionIdentifier)) {
          return;
        }

        const authed = await isAuthed();
        if (!authed) return;
        const user = await getUser<{ status?: string }>();
        if (!user || user.status === "PENDING" || user.status === "REJECTED") {
          return;
        }

        // Wait a tick if still on `/` so IndexRedirect finishes router.replace(homeRoute)
        // first, ensuring Back returns to the home screen instead of a dead spinner.
        if (pathnameRef.current === "/") {
          setTimeout(() => {
            handleNotificationResponse(data, actionIdentifier);
          }, 80);
        } else {
          handleNotificationResponse(data, actionIdentifier);
        }
      })
      .catch(() => {});
  }, [fontsReady, handleNotificationResponse]);

  useEffect(() => {
    // Listen for notifications received while app is in foreground
    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        const data = notification.request.content.data as Record<
          string,
          string
        >;
        if (data?.type === "INTERCOM_CALL") {
          handleNotificationResponse(data);
        } else if (data?.type === "INTERCOM_CALL_CANCELLED") {
          Notifications.dismissAllNotificationsAsync().catch(() => {});
        }
      });

    // Listen for taps on notifications (foreground or background — NOT killed state)
    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data as Record<
          string,
          string
        >;
        handleNotificationResponse(data, response.actionIdentifier);
      });

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, [handleNotificationResponse]);

  if (!fontsReady) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AppContextProvider>
        <IntercomSubscription />
        <SafeAreaProvider>
          <View
            onLayout={onRootLayout}
            style={{
              flex: 1,
              backgroundColor:
                colorScheme === "dark"
                  ? Colors.dark.background
                  : Colors.light.background,
            }}
          >
            <ThemeProvider
              value={colorScheme === "dark" ? DarkNavTheme : LightNavTheme}
            >
              <Stack
                screenOptions={{
                  headerShown: false,
                  animation:
                    Platform.OS === "ios" ? "slide_from_right" : "fade",
                  contentStyle: {
                    backgroundColor: (colorScheme === "dark"
                      ? Colors.dark.background
                      : Colors.light.background) as any,
                  },
                }}
              >
                <Stack.Screen name="index" />
                <Stack.Screen name="auth/login" />
                <Stack.Screen name="auth/register" />
                <Stack.Screen name="auth/forgot-password" />
                <Stack.Screen name="auth/pending" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="admin/index" />
                <Stack.Screen name="admin/add-member" />
                <Stack.Screen name="admin/unit-residency" />
                <Stack.Screen name="gatekeeper" />
                <Stack.Screen name="auth/callback" />
                <Stack.Screen name="resident/directory" />
                <Stack.Screen name="resident/notice-board" />
                <Stack.Screen name="resident/surveys" />
                <Stack.Screen name="resident/election-polls" />
                <Stack.Screen
                  name="intercom/call"
                  options={{
                    headerShown: false,
                    presentation: "fullScreenModal",
                    animation: "slide_from_bottom",
                    gestureEnabled: false,
                  }}
                />
              </Stack>
              <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
            </ThemeProvider>
          </View>
        </SafeAreaProvider>
      </AppContextProvider>
    </QueryClientProvider>
  );
}
