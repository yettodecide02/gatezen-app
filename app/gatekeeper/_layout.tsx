// @ts-nocheck
import React from "react";
import { Tabs } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useResponsive } from "@/hooks/useResponsive";
import { useAppContext } from "@/contexts/AppContext";

export default function GatekeeperTabsLayout() {
  const insets = useSafeAreaInsets();
  const { isDark, bg, tabBarBg, tintText, muted, borderStrong } =
    useThemeColors();
  const { isCompact, isNarrow, isTablet, width } = useResponsive();
  const { enabledFeatures } = useAppContext();

  const hideTab = (feature: string) =>
    enabledFeatures.length > 0 && !enabledFeatures.includes(feature)
      ? { tabBarButton: () => null, tabBarItemStyle: { display: "none" } }
      : {};

  const bottomInset = Math.max(insets.bottom ?? 0, 10);
  const barHeight = 64;
  const barBottom = bottomInset + 8;
  const sideInset = isTablet
    ? Math.max((width - 580) / 2, 24)
    : isNarrow
      ? 4
      : isCompact
        ? 8
        : 12;

  return (
    <Tabs
      initialRouteName="visitors"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tintText as any,
        tabBarInactiveTintColor: muted as any,
        tabBarHideOnKeyboard: true,
        sceneStyle: {
          backgroundColor: bg as any,
        },
        tabBarBackground: () =>
          Platform.OS === "ios" ? (
            <BlurView
              tint={isDark ? "dark" : "light"}
              intensity={90}
              style={{ flex: 1, borderRadius: 24 }}
            />
          ) : (
            <View
              style={{
                flex: 1,
                borderRadius: 24,
                backgroundColor: tabBarBg,
              }}
            />
          ),
        tabBarStyle: {
          position: "absolute",
          bottom: barBottom,
          left: sideInset,
          right: sideInset,
          elevation: Platform.OS === "android" ? 12 : 0,
          backgroundColor: "transparent",
          borderRadius: 24,
          height: barHeight,
          paddingTop: 6,
          paddingBottom: 6,
          paddingHorizontal: isNarrow ? 2 : 4,
          borderWidth: 1,
          borderTopWidth: 1,
          borderColor: borderStrong,
          overflow: "hidden",
          shadowColor: isDark ? "#000000" : "#0F172A",
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: isDark ? 0.35 : 0.12,
          shadowRadius: 18,
        },
        tabBarItemStyle: {
          minWidth: 0,
          paddingHorizontal: isNarrow ? 0 : 1,
          paddingVertical: 3,
        },
        tabBarIconStyle: {
          width: isNarrow ? 34 : 40,
          height: 26,
        },
        tabBarLabel: ({ color, children }) => (
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
            allowFontScaling={false}
            style={{
              color,
              fontSize: isNarrow ? 9 : isCompact ? 9.5 : 10.5,
              fontWeight: "600",
              marginTop: 2,
              textAlign: "center",
              width: "100%",
              paddingHorizontal: 1,
            }}
          >
            {children}
          </Text>
        ),
        tabBarAllowFontScaling: false,
      }}
    >
      <Tabs.Screen
        name="visitors"
        options={{
          title: "Visitors",
          tabBarIcon: ({ color, focused }) => (
            <View
              style={{
                width: 38,
                height: 26,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: focused ? tintText + "1A" : "transparent",
              }}
            >
              <Feather name="users" size={18} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="scanner"
        options={{
          title: "Scan",
          tabBarIcon: ({ color, focused }) => (
            <View
              style={{
                width: 38,
                height: 26,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: focused ? tintText + "1A" : "transparent",
              }}
            >
              <Feather name="maximize" size={18} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="vehicle-search"
        options={{
          title: "Vehicles",
          ...hideTab("VEHICLE_SEARCH"),
          tabBarIcon: ({ color, focused }) => (
            <View
              style={{
                width: 38,
                height: 26,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: focused ? tintText + "1A" : "transparent",
              }}
            >
              <Feather name="search" size={18} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="packages"
        options={{
          title: "Packages",
          ...hideTab("DELIVERY_MANAGEMENT"),
          tabBarIcon: ({ color, focused }) => (
            <View
              style={{
                width: 38,
                height: 26,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: focused ? tintText + "1A" : "transparent",
              }}
            >
              <Feather name="package" size={18} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="intercom"
        options={{
          title: "Intercom",
          tabBarIcon: ({ color, focused }) => (
            <View
              style={{
                width: 38,
                height: 26,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: focused ? tintText + "1A" : "transparent",
              }}
            >
              <Feather name="phone" size={18} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <View
              style={{
                width: 38,
                height: 26,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: focused ? tintText + "1A" : "transparent",
              }}
            >
              <Feather name="user" size={18} color={color} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}
