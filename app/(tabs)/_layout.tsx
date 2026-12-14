// @ts-nocheck
import { useEffect } from "react";
import { Tabs } from "expo-router/tabs";
import { Feather } from "@expo/vector-icons";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useResponsive } from "@/hooks/useResponsive";
import { useAppContext } from "@/contexts/AppContext";
import { router } from "expo-router";

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { bg, tabBarBg, tintText, muted, borderStrong, isDark } =
    useThemeColors();
  const { isCompact, isTablet, width } = useResponsive();
  const { user, enabledFeatures } = useAppContext();

  useEffect(() => {
    if (!user) return;
    if (user.role === "ADMIN") {
      router.replace("/admin");
    } else if (user.role === "GATEKEEPER") {
      router.replace("/gatekeeper/visitors");
    }
  }, [user?.role]);

  const bottomInset = Math.max(insets.bottom ?? 0, 10);
  const barHeight = 64;
  const barBottom = bottomInset + 8;
  const sideInset = isTablet ? Math.max((width - 480) / 2, 24) : isCompact ? 14 : 20;

  return (
    <Tabs
      initialRouteName="home"
      detachInactiveScreens={false}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tintText as any,
        tabBarInactiveTintColor: muted as any,
        tabBarHideOnKeyboard: true,
        sceneStyle: {
          backgroundColor: bg as any,
        },
        tabBarStyle: {
          position: "absolute",
          left: sideInset,
          right: sideInset,
          bottom: barBottom,
          backgroundColor: tabBarBg,
          borderRadius: 24,
          height: barHeight,
          paddingTop: 6,
          paddingBottom: 6,
          paddingHorizontal: 10,
          borderWidth: 1,
          borderTopWidth: 1,
          borderColor: borderStrong,
          overflow: "hidden",
          elevation: Platform.OS === "android" ? 12 : 0,
          shadowColor: isDark ? "#000000" : "#0F172A",
          shadowOpacity: Platform.OS === "ios" ? (isDark ? 0.35 : 0.12) : 0,
          shadowRadius: Platform.OS === "ios" ? 18 : 0,
          shadowOffset: { width: 0, height: 8 },
        },
        tabBarItemStyle: {
          minWidth: 0,
          borderRadius: 16,
          paddingVertical: 4,
        },
        tabBarIconStyle: {
          width: 48,
          height: 28,
        },
        tabBarLabelStyle: {
          fontSize: isCompact ? 10.5 : 11.5,
          fontWeight: "600",
          marginTop: 2,
        },
        tabBarAllowFontScaling: false,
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
          tabBarIcon: ({ color, focused }) => (
            <View
              style={{
                width: 44,
                height: 28,
                borderRadius: 12,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: focused ? tintText + "1A" : "transparent",
              }}
            >
              <Feather name="package" color={color as any} size={19} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarLabel: "Home",
          tabBarIcon: ({ color, focused }) => (
            <View
              style={{
                width: 44,
                height: 28,
                borderRadius: 12,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: focused ? tintText + "1A" : "transparent",
              }}
            >
              <Feather name="home" color={color as any} size={19} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarLabel: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <View
              style={{
                width: 44,
                height: 28,
                borderRadius: 12,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: focused ? tintText + "1A" : "transparent",
              }}
            >
              <Feather name="user" color={color as any} size={19} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}
