import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Keyboard,
  LayoutChangeEvent,
  PanResponder,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import Svg, {
  Defs,
  LinearGradient as SvgGradient,
  Rect,
  Stop,
} from "react-native-svg";
import Animated, {
  Extrapolation,
  SharedValue,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useResponsive } from "@/hooks/useResponsive";

const TRACK_PADDING = 4;
const BAR_HEIGHT = 64;
const PILL_HEIGHT = BAR_HEIGHT - TRACK_PADDING * 2;

const SPRING_CONFIG = {
  damping: 14,
  stiffness: 200,
  mass: 0.8,
};

const ICON_MAP: Record<string, React.ComponentProps<typeof Feather>["name"]> = {
  home: "home",
  mypackages: "package",
  profile: "user",
  visitors: "users",
  scanner: "maximize",
  "vehicle-search": "search",
  packages: "package",
  intercom: "phone",
};

/* ------------------------------------------------------------------ */
/* Brand-based glass tokens (GateZen: #0A7EA4 light / #38BDF8 dark)    */
/* ------------------------------------------------------------------ */
function getTokens(isDark: boolean) {
  return isDark
    ? {
        // track (Smoked Graphite)
        trackFillAndroid: "rgba(11,15,20,0.96)",
        trackFillIOS: "rgba(11,15,20,0.65)",
        trackTint: ["rgba(255,255,255,0)", "rgba(255,255,255,0)"] as const,
        trackRimHi: 0.12,
        trackRimMidColor: "#FFFFFF",
        trackRimMidOpacity: 0.05,
        // pill
        pillFill: "#212832",
        pillSheen: "rgba(255,255,255,0)",
        pillGlow: "rgba(255,255,255,0)",
        pillRimHi: 0.16,
        pillRimMidColor: "#FFFFFF",
        pillRimMidOpacity: 0.08,
        // shadow
        shadowColor: "#000000",
        shadowOpacity: 0.55,
        // icons & labels
        inactive: "#7D8590",
        active: "#38BDF8",
        activeLabel: "#E6EDF3",
        // scroll scrim (screen background rgb: #0D1117)
        scrimRGB: "13,17,23",
      }
    : {
        trackFillAndroid: "rgba(255,255,255,0.84)",
        trackFillIOS: "rgba(255,255,255,0.38)",
        trackTint: ["rgba(10,126,164,0.03)", "rgba(10,126,164,0.005)"] as const,
        trackRimHi: 0.72,
        trackRimMidColor: "#0F172A",
        trackRimMidOpacity: 0.08,
        pillFill: "rgba(10,126,164,0.07)",
        pillSheen: "rgba(255,255,255,0.40)",
        pillGlow: "rgba(10,126,164,0.06)",
        pillRimHi: 0.70,
        pillRimMidColor: "#0F172A",
        pillRimMidOpacity: 0.10,
        shadowColor: "#0F172A",
        shadowOpacity: 0.08,
        inactive: "#64748B",
        active: "#0A7EA4",
        activeLabel: "#0A7EA4",
        scrimRGB: "246,247,249",
      };
}

/* ------------------------------------------------------------------ */
/* Perimeter rim: one crisp gradient stroke around the whole capsule.  */
/* Bright top-left + bottom-right, quiet in the middle.                */
/* ------------------------------------------------------------------ */
function GlassRim({
  id,
  width,
  height,
  hi,
  midColor,
  midOpacity,
  strokeWidth = 1.2,
}: {
  id: string;
  width: number;
  height: number;
  hi: number;
  midColor: string;
  midOpacity: number;
  strokeWidth?: number;
}) {
  if (width <= 0) return null;
  const inset = strokeWidth / 2;
  return (
    <Svg
      width={width}
      height={height}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      <Defs>
        <SvgGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={hi} />
          <Stop offset="0.38" stopColor={midColor} stopOpacity={midOpacity} />
          <Stop offset="0.62" stopColor={midColor} stopOpacity={midOpacity} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={hi * 0.7} />
        </SvgGradient>
      </Defs>
      <Rect
        x={inset}
        y={inset}
        width={width - strokeWidth}
        height={height - strokeWidth}
        rx={height / 2 - inset}
        ry={height / 2 - inset}
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth={strokeWidth}
      />
    </Svg>
  );
}

/* ------------------------------------------------------------------ */
/* Tab item: icon + label colors follow the pill, not the route index. */
/* Two stacked copies cross-fade based on pill proximity.              */
/* ------------------------------------------------------------------ */
function TabContent({
  iconName,
  label,
  color,
  labelColor,
  iconSize,
  fontSize,
  bold,
  iconStyle,
}: {
  iconName: React.ComponentProps<typeof Feather>["name"];
  label: string;
  color: string;
  labelColor?: string;
  iconSize: number;
  fontSize: number;
  bold: boolean;
  iconStyle: StyleProp<ViewStyle>;
}) {
  return (
    <>
      <Animated.View style={iconStyle}>
        <Feather name={iconName} size={iconSize} color={color} />
      </Animated.View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.72}
        allowFontScaling={false}
        style={[
          styles.label,
          { color: labelColor ?? color, fontSize, fontWeight: bold ? "700" : "600" },
        ]}
      >
        {label}
      </Text>
    </>
  );
}

function TabItem({
  index,
  thumbWidth,
  x,
  isActive,
  iconName,
  label,
  iconSize,
  fontSize,
  activeColor,
  activeLabelColor,
  inactiveColor,
  onPress,
}: {
  index: number;
  thumbWidth: number;
  x: SharedValue<number>;
  isActive: boolean;
  iconName: React.ComponentProps<typeof Feather>["name"];
  label: string;
  iconSize: number;
  fontSize: number;
  activeColor: string;
  activeLabelColor?: string;
  inactiveColor: string;
  onPress: () => void;
}) {
  // 0 = pill far away, 1 = pill exactly under this tab
  const activeness = useDerivedValue(() => {
    if (thumbWidth <= 0) return isActive ? 1 : 0;
    return interpolate(
      x.value,
      [(index - 1) * thumbWidth, index * thumbWidth, (index + 1) * thumbWidth],
      [0, 1, 0],
      Extrapolation.CLAMP,
    );
  });

  const iconScale = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + 0.12 * activeness.value }],
  }));
  const inactiveStyle = useAnimatedStyle(() => ({
    opacity: 1 - activeness.value,
  }));
  const activeStyle = useAnimatedStyle(() => ({
    opacity: activeness.value,
  }));

  return (
    <Pressable
      onPress={onPress}
      style={styles.tabButton}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
    >
      <Animated.View style={[styles.tabContent, inactiveStyle]}>
        <TabContent
          iconName={iconName}
          label={label}
          color={inactiveColor}
          iconSize={iconSize}
          fontSize={fontSize}
          bold={false}
          iconStyle={iconScale}
        />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.tabContent, activeStyle]}
      >
        <TabContent
          iconName={iconName}
          label={label}
          color={activeColor}
          labelColor={activeLabelColor}
          iconSize={iconSize}
          fontSize={fontSize}
          bold
          iconStyle={iconScale}
        />
      </Animated.View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */

interface LiquidGlassTabBarProps extends BottomTabBarProps {
  maxWidth?: number;
  /** Fades scrolling content out above the bar so labels stay readable. */
  scrim?: boolean;
}

export function LiquidGlassTabBar({
  state,
  descriptors,
  navigation,
  maxWidth = 520,
  scrim = true,
}: LiquidGlassTabBarProps) {
  const insets = useSafeAreaInsets();
  const { isDark } = useThemeColors();
  const { isCompact, isNarrow, isTablet, width } = useResponsive();
  const g = getTokens(isDark);

  const [trackWidth, setTrackWidth] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const visibleRoutes = useMemo(() => {
    return state.routes.filter((route) => {
      const opts = descriptors[route.key]?.options as any;
      if (opts?.tabBarItemStyle?.display === "none") return false;
      return true;
    });
  }, [state.routes, descriptors]);

  const activeRouteKey = state.routes[state.index]?.key;
  const activeVisibleIndex = Math.max(
    0,
    visibleRoutes.findIndex((r) => r.key === activeRouteKey),
  );

  const tabCount = Math.max(visibleRoutes.length, 1);
  const innerWidth = Math.max(0, trackWidth - TRACK_PADDING * 2);
  const thumbWidth = innerWidth / tabCount;

  const translateX = useSharedValue(0);
  const dragging = useSharedValue(0);
  const velocity = useSharedValue(0);
  const dragStartXRef = useRef(0);
  const currentThumbXRef = useRef(0);
  const lastHapticIndexRef = useRef(0);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardVisible(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (thumbWidth <= 0) return;
    const target = activeVisibleIndex * thumbWidth;
    currentThumbXRef.current = target;
    translateX.value = withSpring(target, SPRING_CONFIG);
  }, [activeVisibleIndex, thumbWidth]);

  const navigateToIndex = (idx: number, withHaptic = true) => {
    const route = visibleRoutes[idx];
    if (!route) return;
    const event = navigation.emit({
      type: "tabPress",
      target: route.key,
      canPreventDefault: true,
    });
    if (route.key !== activeRouteKey && !event.defaultPrevented) {
      if (withHaptic) Haptics.selectionAsync().catch(() => {});
      navigation.navigate(route.name, route.params);
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 6 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderGrant: () => {
          dragging.value = withSpring(1, SPRING_CONFIG);
          dragStartXRef.current = currentThumbXRef.current;
          lastHapticIndexRef.current =
            thumbWidth > 0 ? Math.round(currentThumbXRef.current / thumbWidth) : 0;
        },
        onPanResponderMove: (_, gesture) => {
          if (thumbWidth <= 0) return;
          velocity.value = gesture.vx;
          const maxX = Math.max(0, innerWidth - thumbWidth);
          const nextX = Math.max(0, Math.min(maxX, dragStartXRef.current + gesture.dx));
          currentThumbXRef.current = nextX;
          translateX.value = nextX;

          // Haptic tick each time the pill crosses into a new tab
          const idx = Math.max(
            0,
            Math.min(tabCount - 1, Math.round(nextX / thumbWidth)),
          );
          if (idx !== lastHapticIndexRef.current) {
            lastHapticIndexRef.current = idx;
            Haptics.selectionAsync().catch(() => {});
          }
        },
        onPanResponderRelease: () => {
          dragging.value = withSpring(0, SPRING_CONFIG);
          velocity.value = withSpring(0, { damping: 12, stiffness: 180 });
          if (thumbWidth <= 0) return;
          const nearest = Math.round(currentThumbXRef.current / thumbWidth);
          const clamped = Math.max(0, Math.min(tabCount - 1, nearest));
          const target = clamped * thumbWidth;
          currentThumbXRef.current = target;
          translateX.value = withSpring(target, SPRING_CONFIG);
          // haptic already fired while dragging
          navigateToIndex(clamped, false);
        },
        onPanResponderTerminate: () => {
          dragging.value = withSpring(0, SPRING_CONFIG);
          velocity.value = withSpring(0, { damping: 12, stiffness: 180 });
          if (thumbWidth <= 0) return;
          const target = activeVisibleIndex * thumbWidth;
          currentThumbXRef.current = target;
          translateX.value = withSpring(target, SPRING_CONFIG);
        },
      }),
    [
      thumbWidth,
      innerWidth,
      tabCount,
      activeVisibleIndex,
      visibleRoutes,
      activeRouteKey,
      navigation,
    ],
  );

  // Velocity-based liquid stretch + gentle drag lift (capped so the pill
  // never crowds the track edges)
  const pillAnimatedStyle = useAnimatedStyle(() => {
    const stretch = Math.min(Math.abs(velocity.value) * 0.14, 0.12);
    return {
      transform: [
        { translateX: translateX.value },
        { scaleX: 1 + stretch + dragging.value * 0.05 },
        { scaleY: 1 - stretch * 0.5 + dragging.value * 0.05 },
      ],
    };
  });

  // Pill rim stays faintly visible at rest and brightens while dragging
  const pillRimStyle = useAnimatedStyle(() => ({
    opacity: 0.75 + dragging.value * 0.25,
  }));

  if (keyboardVisible) return null;

  const bottomInset = Math.max(insets.bottom ?? 0, 10);
  const barBottom = bottomInset + 8;
  const sideInset = isTablet
    ? Math.max((width - maxWidth) / 2, 24)
    : isNarrow
      ? 6
      : isCompact
        ? 10
        : 14;

  const iconSize = tabCount >= 6 ? 17 : 19;
  const fontSize =
    tabCount >= 6 ? (isNarrow ? 9 : isCompact ? 9.5 : 10) : isCompact ? 10.5 : 11.5;

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && w !== trackWidth) setTrackWidth(w);
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          left: sideInset,
          right: sideInset,
          bottom: barBottom,
        },
      ]}
    >
      {/* Scroll scrim: fades cards out before they reach the labels */}
      {scrim && (
        <LinearGradient
          pointerEvents="none"
          colors={[
            `rgba(${g.scrimRGB},0)`,
            `rgba(${g.scrimRGB},0.7)`,
            `rgba(${g.scrimRGB},0.95)`,
          ]}
          locations={[0, 0.5, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={{
            position: "absolute",
            left: -sideInset,
            right: -sideInset,
            top: -44,
            bottom: -barBottom,
          }}
        />
      )}

      <View
        onLayout={onLayout}
        {...panResponder.panHandlers}
        style={[
          styles.track,
          {
            height: BAR_HEIGHT,
            shadowColor: g.shadowColor,
            shadowOpacity: g.shadowOpacity,
          },
        ]}
      >
        {/* 1. Track base: blur on iOS, denser tinted fill on Android */}
        {Platform.OS === "ios" ? (
          <>
            <BlurView
              tint={isDark ? "dark" : "light"}
              intensity={85}
              style={StyleSheet.absoluteFill}
            />
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor: g.trackFillIOS }]}
            />
          </>
        ) : (
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: g.trackFillAndroid },
            ]}
          />
        )}

        {/* 2. Diagonal brand tint wash */}
        <LinearGradient
          colors={[...g.trackTint]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        {/* 3. Track perimeter rim (replaces border + top specular line) */}
        <GlassRim
          id="trackRim"
          width={trackWidth}
          height={BAR_HEIGHT}
          hi={g.trackRimHi}
          midColor={g.trackRimMidColor}
          midOpacity={g.trackRimMidOpacity}
        />

        {/* 4. Sliding liquid glass pill (behind the tab row) */}
        {thumbWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[styles.thumb, { width: thumbWidth, left: TRACK_PADDING }, pillAnimatedStyle]}
          >
            {/* tinted body */}
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor: g.pillFill }]}
            />
            {/* top sheen */}
            <LinearGradient
              colors={[g.pillSheen, "rgba(255,255,255,0)"]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
            {/* short, soft bottom glow */}
            <LinearGradient
              colors={["rgba(255,255,255,0)", g.pillGlow]}
              start={{ x: 0.5, y: 0.7 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            {/* perimeter rim */}
            <Animated.View style={[StyleSheet.absoluteFill, pillRimStyle]}>
              <GlassRim
                id="pillRim"
                width={thumbWidth}
                height={PILL_HEIGHT}
                hi={g.pillRimHi}
                midColor={g.pillRimMidColor}
                midOpacity={g.pillRimMidOpacity}
              />
            </Animated.View>
          </Animated.View>
        )}

        {/* 5. Single tab row; colors follow the pill position */}
        <View style={styles.row}>
          {visibleRoutes.map((route, idx) => {
            const opts = descriptors[route.key]?.options;
            const label =
              typeof opts?.tabBarLabel === "string"
                ? opts.tabBarLabel
                : (opts?.title ?? route.name);
            const iconName = ICON_MAP[route.name] ?? "circle";

            return (
              <TabItem
                key={route.key}
                index={idx}
                thumbWidth={thumbWidth}
                x={translateX}
                isActive={route.key === activeRouteKey}
                iconName={iconName}
                label={label}
                iconSize={iconSize}
                fontSize={fontSize}
                activeColor={g.active}
                activeLabelColor={g.activeLabel}
                inactiveColor={g.inactive}
                onPress={() => navigateToIndex(idx)}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
  },
  track: {
    borderRadius: 9999,
    padding: TRACK_PADDING,
    overflow: "hidden",
    justifyContent: "center",
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    // Android draws elevation shadows through translucent fills,
    // so keep this low
    elevation: Platform.OS === "android" ? 4 : 0,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    zIndex: 2,
  },
  tabButton: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  tabContent: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  label: {
    textAlign: "center",
    width: "100%",
  },
  thumb: {
    position: "absolute",
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    borderRadius: 9999,
    overflow: "hidden",
    zIndex: 1,
  },
});
