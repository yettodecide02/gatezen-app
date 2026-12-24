// @ts-nocheck
import { useEffect } from "react";
import { Tabs } from "expo-router/tabs";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useAppContext } from "@/contexts/AppContext";
import { router } from "expo-router";
import { LiquidGlassTabBar } from "@/components/LiquidGlassTabBar";

export default function TabsLayout() {
  const { bg } = useThemeColors();
  const { user, enabledFeatures } = useAppContext();

  useEffect(() => {
    if (!user) return;
    if (user.role === "ADMIN") {
      router.replace("/admin");
    } else if (user.role === "GATEKEEPER") {
      router.replace("/gatekeeper/visitors");
    }
  }, [user?.role]);

  return (
    <Tabs
      initialRouteName="home"
      detachInactiveScreens={false}
      tabBar={(props) => <LiquidGlassTabBar {...props} maxWidth={480} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: {
          backgroundColor: bg as any,
        },
      }}
    >
      <Tabs.Screen
        name="mypackages"
        options={{
          title: "Packages",
          tabBarLabel: "Packages",
          ...(enabledFeatures.length > 0 &&
          !enabledFeatures.includes("DELIVERY_MANAGEMENT")
            ? { tabBarButton: () => null, tabBarItemStyle: { display: "none" } }
            : {}),
        }}
      />
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarLabel: "Home",
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarLabel: "Profile",
        }}
      />
    </Tabs>
  );
}
