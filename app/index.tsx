import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { getUser, isAuthed, logout } from "@/lib/auth";

export default function IndexRedirect() {
  useEffect(() => {
    (async () => {
      const authed = await isAuthed();
      if (!authed) {
        router.replace("/auth/login");
        return;
      }

      // If app was launched from an actionable notification response, let _layout handle the deep link
      const lastResponse = await Notifications.getLastNotificationResponseAsync().catch(() => null);
      if (lastResponse) {
        const data = lastResponse.notification.request.content.data as
          | Record<string, string>
          | undefined;
        const isIntercom = data?.type === "INTERCOM_CALL";
        const sentAt = data?.sentAt ? Number(data.sentAt) : 0;
        const isStaleCall = isIntercom && sentAt > 0 && Date.now() - sentAt > 45_000;
        const isDeclinedCall = isIntercom && lastResponse.actionIdentifier === "DECLINE";
        const isCancelledCall = data?.type === "INTERCOM_CALL_CANCELLED";
        if (!isStaleCall && !isDeclinedCall && !isCancelledCall) {
          return;
        }
      }

      const user = await getUser<{ status?: string; role?: string }>();
      if (user?.status === "REJECTED") {
        await logout();
        router.replace("/auth/login");
      } else if (user?.status === "PENDING") {
        router.replace("/auth/pending");
      } else if (user?.role === "ADMIN") {
        router.replace("/admin");
      } else if (user?.role === "GATEKEEPER") {
        router.replace("/gatekeeper/visitors");
      } else {
        router.replace("/(tabs)/home");
      }
    })();
  }, []);
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator />
    </View>
  );
}
