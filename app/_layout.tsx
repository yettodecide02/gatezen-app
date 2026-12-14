import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { Stack, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef } from "react";
import { Platform, View } from "react-native";
import "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { QueryClientProvider } from "@tanstack/react-query";
import { AppContextProvider } from "@/contexts/AppContext";
import { useAppContext } from "@/contexts/AppContext";
import { useColorScheme } from "@/hooks/useColorScheme";
import { setupAxiosInterceptors } from "@/lib/api";
import { getToken } from "@/lib/auth";
import queryClient from "@/lib/queryClient";
import {
  busyCall,
  emitBusyMissedCall,
  getActiveCallId,
  subscribeToIncomingCalls,
} from "@/lib/intercom";
import {
  configureNotificationHandler,
  createNotificationChannel,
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
      if (
        (pathnameRef.current?.includes("intercom/call") || activeCallId) &&
        activeCallId !== payload.callId
      ) {
        handledIntercomCallIds.add(payload.callId);
        busyCall(payload, user.id).catch(() => {});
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

// Configure foreground notification behaviour once at the module level
configureNotificationHandler();
// Create the Android notification channel at raw startup, before any JWT is
// available, so Android never silently discards notifications due to a missing channel.
createNotificationChannel().catch(() => {});

import { Colors } from "@/constants/Colors";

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

  const [loaded] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  // Shared handler so the same navigation logic runs for both:
  //   (a) background/foreground notification taps  → addNotificationResponseReceivedListener
  //   (b) killed-app launches via notification tap → getLastNotificationResponseAsync
  const handleNotificationResponse = useCallback(
    (data: Record<string, string>, actionIdentifier?: string) => {
      if (!data?.type) return;
      switch (data.type) {
        case "VISITOR_CHECKIN":
        case "VISITOR_CHECKOUT":
          router.push("/resident/visitors/passes");
          break;
        case "PACKAGE":
          router.push("/(tabs)/mypackages");
          break;
        case "ANNOUNCEMENT":
          router.push("/(tabs)/home");
          break;
        case "notice":
          router.push("/resident/notice-board");
          break;
        case "survey":
          router.push("/resident/surveys");
          break;
        case "poll":
          router.push("/resident/election-polls");
          break;
        case "MEETING":
          router.push("/resident/meetings");
          break;
        case "EMERGENCY_SOS":
          router.push("/resident/community/emergency");
          break;
        case "TICKET_UPDATE":
          router.push("/resident/maintenance");
          break;
        case "MAINTENANCE_REQUEST":
          router.push("/admin/maintenance");
          break;
        case "VEHICLE_REQUEST":
          router.push("/admin/vehicles");
          break;
        case "NEW_RESIDENT":
        case "NEW_USER":
          router.push("/admin");
          break;
        case "BOOKING_REMINDER":
          router.push("/resident/bookings");
          break;
        case "INTERCOM_CALL": {
          if (actionIdentifier === "DECLINE") {
            Notifications.dismissAllNotificationsAsync().catch(() => {});
            break;
          }
          const sentAt = data.sentAt ? Number(data.sentAt) : 0;
          if (sentAt > 0 && Date.now() - sentAt > 45_000) {
            break;
          }
          if (
            data.callId &&
            data.callerId &&
            !handledIntercomCallIds.has(data.callId)
          ) {
            const activeCallId = getActiveCallId();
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
              break;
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
          break;
        }
        default:
          break;
      }
    },
    [],
  );

  // Handle the notification that LAUNCHED the app from a killed state,
  // only after fonts are loaded so the Stack navigator is mounted.
  useEffect(() => {
    if (!loaded || lastResponseHandledRef.current) return;
    lastResponseHandledRef.current = true;
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!response) return;
      const data = response.notification.request.content.data as Record<
        string,
        string
      >;
      handleNotificationResponse(data, response.actionIdentifier);
    });
  }, [loaded, handleNotificationResponse]);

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

  if (!loaded) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AppContextProvider>
        <IntercomSubscription />
        <SafeAreaProvider>
          <View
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
                initialRouteName="auth/login"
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
