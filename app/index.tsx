import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { getUser, isAuthed } from "@/lib/auth";

export default function IndexRedirect() {
  useEffect(() => {
    (async () => {
      const authed = await isAuthed();
      if (!authed) {
        router.replace("/auth/login");
        return;
      }

      // If app was launched from a notification response, let _layout handle the deep link
      const lastResponse = await Notifications.getLastNotificationResponseAsync().catch(() => null);
      if (lastResponse) {
        return;
      }

      const user = await getUser<{ status?: string; role?: string }>();
      if (user?.status === "PENDING") {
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
