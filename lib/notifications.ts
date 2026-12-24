import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";
import axios, { isAxiosError } from "axios";
import { config } from "@/lib/config";

/**
 * Configure how notifications appear when the app is in the foreground.
 * Call this once at app startup (e.g. in _layout.tsx).
 */
export function configureNotificationHandler() {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const data = notification.request.content.data as
        | Record<string, string>
        | undefined;
      if (
        data?.type === "INTERCOM_CALL" ||
        data?.type === "INTERCOM_CALL_CANCELLED"
      ) {
        return {
          shouldShowBanner: false,
          shouldShowList: false,
          shouldPlaySound: false,
          shouldSetBadge: false,
        };
      }
      return {
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      };
    },
  });
}

/**
 * Create the Android notification channels used for CGate notifications
 * (standard channel + high-priority incoming-call ringtone channel) and
 * register interactive call categories.
 * Safe to call multiple times; Android's setNotificationChannelAsync is idempotent.
 */
export async function createNotificationChannel(): Promise<void> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "CGate",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#6366F1",
      sound: "default",
    });

    await Notifications.setNotificationChannelAsync("intercom_calls", {
      name: "Incoming Intercom Calls",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 800, 500, 800, 500, 800, 500, 800],
      enableVibrate: true,
      lightColor: "#10B981",
      sound: "ring.mp3",
      bypassDnd: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      audioAttributes: {
        usage: Notifications.AndroidAudioUsage.NOTIFICATION_RINGTONE,
        contentType: Notifications.AndroidAudioContentType.SONIFICATION,
      },
    });
  }

  await Notifications.setNotificationCategoryAsync("INTERCOM_CALL", [
    {
      identifier: "ANSWER",
      buttonTitle: "Answer",
      options: { opensAppToForeground: true },
    },
    {
      identifier: "DECLINE",
      buttonTitle: "Decline",
      options: { opensAppToForeground: false, isDestructive: true },
    },
  ]).catch(() => {});
}

/**
 * Register for push notifications, obtain the Expo push token,
 * and save it to the backend so the server can send notifications.
 *
 * @param jwtToken  - The JWT returned by /auth/login, used to authenticate the backend call.
 */
export async function registerForPushNotifications(
  jwtToken: string,
): Promise<void> {
  // Push notifications only work on real devices
  if (!Device.isDevice) {
    console.log("Push notifications require a physical device.");
    return;
  }

  // Request permission
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    console.log("Push notification permission not granted.");
    return;
  }

  // Get the Expo push token
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) {
    console.warn("EAS projectId not found in app config.");
    return;
  }

  try {
    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    const pushToken = tokenData.data;
    console.log("[Push] Registering token:", pushToken);

    // Save the token to the backend
    await axios.post(
      `${config.backendUrl}/notifications/token`,
      { pushToken },
      {
        headers: {
          Authorization: `Bearer ${jwtToken}`,
          "Content-Type": "application/json",
        },
      },
    );
    console.log("[Push] Token saved successfully");
  } catch (error) {
    console.error("[Push] Token registration failed:", error);
  }
}

/**
 * Clear the push token from the backend on logout
 * so the user no longer receives notifications after signing out.
 *
 * @param jwtToken - The current JWT token.
 */
export async function unregisterPushNotifications(
  jwtToken: string,
): Promise<void> {
  try {
    await axios.delete(`${config.backendUrl}/notifications/token`, {
      timeout: 4000,
      headers: {
        Authorization: `Bearer ${jwtToken}`,
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    // Ignore 401s on logout since an expired/invalid token is already unauthorized
    if (isAxiosError(error) && error.response?.status === 401) {
      return;
    }
    console.warn("Failed to clear push token:", error);
  }
}

/**
 * Single source of truth for notification types that have a navigation route.
 * Used by both `app/index.tsx` and `app/_layout.tsx` so startup routing never
 * defers to a notification handler that silently ignores the payload.
 */
export const HANDLED_NOTIFICATION_ROUTES: Record<string, string> = {
  VISITOR_CHECKIN: "/resident/visitors/passes",
  VISITOR_CHECKOUT: "/resident/visitors/passes",
  PACKAGE: "/(tabs)/mypackages",
  ANNOUNCEMENT: "/(tabs)/home",
  notice: "/resident/notice-board",
  survey: "/resident/surveys",
  poll: "/resident/election-polls",
  MEETING: "/resident/meetings",
  EMERGENCY_SOS: "/resident/community/emergency",
  TICKET_UPDATE: "/resident/maintenance",
  MAINTENANCE_REQUEST: "/admin/maintenance",
  VEHICLE_REQUEST: "/admin/vehicles",
  NEW_RESIDENT: "/admin",
  NEW_USER: "/admin",
  BOOKING_REMINDER: "/resident/bookings",
};

/**
 * Returns true if the given notification payload & action represent an
 * actionable notification that `_layout.tsx` will actively navigate to.
 *
 * Importantly, returns `false` for spurious Android/Samsung launch `Intent`
 * extras (which `expo-notifications` wraps as a NotificationResponse with no
 * `data.type`), unknown types, declined/cancelled calls, and stale/incomplete
 * intercom call payloads.
 */
export function isActionableNotificationResponse(
  data?: Record<string, string> | null,
  actionIdentifier?: string,
): boolean {
  const type = data?.type;
  if (!type) return false;

  if (type === "INTERCOM_CALL") {
    if (actionIdentifier === "DECLINE") return false;
    if (!data?.callId || !data?.callerId) return false;
    const sentAt = data.sentAt ? Number(data.sentAt) : 0;
    if (sentAt > 0 && Date.now() - sentAt > 45_000) return false;
    return true;
  }

  return Object.prototype.hasOwnProperty.call(HANDLED_NOTIFICATION_ROUTES, type);
}
