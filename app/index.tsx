import { useEffect, useRef } from "react";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import BrandedSplash from "@/components/BrandedSplash";
import { getUser, isAuthed, logout } from "@/lib/auth";
import { isActionableNotificationResponse } from "@/lib/notifications";

const BOOT_TIMEOUT_MS = 5000;
const MIN_SPLASH_MS = 1200;

export default function IndexRedirect() {
  const navigatedRef = useRef(false);

  useEffect(() => {
    const go = (route: string) => {
      if (navigatedRef.current) return;
      navigatedRef.current = true;
      router.replace(route as any);
    };

    const timer = setTimeout(() => {
      go("/auth/login");
    }, BOOT_TIMEOUT_MS);

    (async () => {
      const startedAt = Date.now();
      let fastLaunch = false;

      const finishTo = async (route: string) => {
        if (!fastLaunch) {
          const remaining = MIN_SPLASH_MS - (Date.now() - startedAt);
          if (remaining > 0) {
            await new Promise((resolve) => setTimeout(resolve, remaining));
          }
        }
        go(route);
      };

      try {
        // Clean up any spurious/stale Android launch-intent notification payload
        // (e.g. Samsung OneUI launcher extras wrapped by expo-notifications with no data.type).
        const lastResponse = await Notifications.getLastNotificationResponseAsync().catch(
          () => null,
        );
        if (lastResponse) {
          const data = lastResponse.notification.request.content.data as
            | Record<string, string>
            | undefined;
          if (!isActionableNotificationResponse(data, lastResponse.actionIdentifier)) {
            Notifications.clearLastNotificationResponseAsync().catch(() => {});
          } else {
            // Skip artificial splash hold when cold-launched from an incoming call/notification.
            fastLaunch = true;
          }
        }

        const authed = await isAuthed();
        if (!authed) {
          await finishTo("/auth/login");
          return;
        }

        const user = await getUser<{ status?: string; role?: string }>();
        if (!user) {
          await finishTo("/auth/login");
          return;
        }

        if (user.status === "REJECTED") {
          await logout();
          await finishTo("/auth/login");
          return;
        }

        // Always replace `/` with the user's home screen so IndexRedirect is
        // never stranded on the back stack or stuck waiting for _layout.
        if (user.status === "PENDING") {
          await finishTo("/auth/pending");
        } else if (user.role === "ADMIN") {
          await finishTo("/admin");
        } else if (user.role === "GATEKEEPER") {
          await finishTo("/gatekeeper/visitors");
        } else {
          await finishTo("/(tabs)/home");
        }
      } catch {
        await finishTo("/auth/login");
      } finally {
        clearTimeout(timer);
      }
    })();

    return () => {
      clearTimeout(timer);
    };
  }, []);

  return <BrandedSplash />;
}
