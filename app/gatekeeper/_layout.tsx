// @ts-nocheck
import { Tabs } from "expo-router";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useAppContext } from "@/contexts/AppContext";
import { LiquidGlassTabBar } from "@/components/LiquidGlassTabBar";

export default function GatekeeperTabsLayout() {
  const { bg } = useThemeColors();
  const { enabledFeatures } = useAppContext();

  const hideTab = (feature: string) =>
    enabledFeatures.length > 0 && !enabledFeatures.includes(feature)
      ? { tabBarButton: () => null, tabBarItemStyle: { display: "none" } }
      : {};

  return (
    <Tabs
      initialRouteName="visitors"
      tabBar={(props) => <LiquidGlassTabBar {...props} maxWidth={580} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: {
          backgroundColor: bg as any,
        },
      }}
    >
      <Tabs.Screen
        name="visitors"
        options={{
          title: "Visitors",
        }}
      />
      <Tabs.Screen
        name="scanner"
        options={{
          title: "Scan",
        }}
      />
      <Tabs.Screen
        name="vehicle-search"
        options={{
          title: "Vehicles",
          ...hideTab("VEHICLE_SEARCH"),
        }}
      />
      <Tabs.Screen
        name="packages"
        options={{
          title: "Packages",
          ...hideTab("DELIVERY_MANAGEMENT"),
        }}
      />
      <Tabs.Screen
        name="intercom"
        options={{
          title: "Intercom",
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
        }}
      />
    </Tabs>
  );
}
