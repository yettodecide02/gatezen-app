import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useResponsive } from "@/hooks/useResponsive";

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  icon?: React.ComponentProps<typeof Feather>["name"];
  accentColor?: string;
  rightElement?: React.ReactNode;
  bottomContent?: React.ReactNode;
}

/**
 * Consistent, overflow-safe screen header.
 * Left container uses `flex: 1, minWidth: 0` so long titles truncate cleanly
 * without pushing rightElement off-screen on compact devices.
 */
export default function ScreenHeader({
  title,
  subtitle,
  showBack = true,
  onBack,
  icon,
  accentColor,
  rightElement,
  bottomContent,
}: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const { surface, text, muted, tint, tintSoft, borderCol } = useThemeColors();
  const { isCompact, horizontalPadding } = useResponsive();
  const iconAccent = accentColor || tint;

  return (
    <View
      style={[
        styles.wrapper,
        {
          paddingTop: Math.max(insets.top, 14) + 4,
          paddingHorizontal: horizontalPadding,
          paddingBottom: bottomContent ? 0 : 14,
          backgroundColor: surface,
          borderBottomColor: borderCol,
        },
      ]}
    >
      <View style={[styles.row, { paddingBottom: bottomContent ? 12 : 0 }]}>
        <View style={styles.left}>
          {showBack && (
            <Pressable
              onPress={onBack ?? (() => router.back())}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={({ pressed }) => [
                styles.backBtn,
                {
                  borderColor: borderCol,
                  backgroundColor: pressed ? tintSoft : "transparent",
                },
              ]}
            >
              <Feather name="arrow-left" size={18} color={text} />
            </Pressable>
          )}
          {icon && (
            <View
              style={[
                styles.iconWrap,
                { backgroundColor: iconAccent + "1A" },
              ]}
            >
              <Feather name={icon} size={18} color={iconAccent} />
            </View>
          )}
          <View style={styles.titleWrap}>
            <Text
              style={[
                styles.title,
                { color: text, fontSize: isCompact ? 18 : 20 },
              ]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {title}
            </Text>
            {subtitle ? (
              <Text
                style={[styles.subtitle, { color: muted }]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        {rightElement ? <View style={styles.right}>{rightElement}</View> : null}
      </View>

      {bottomContent}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderBottomWidth: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  left: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 1,
  },
  right: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
