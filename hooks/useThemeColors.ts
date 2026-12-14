import { Platform } from "react-native";
import { Colors } from "@/constants/Colors";
import { useColorScheme } from "@/hooks/useColorScheme";

/**
 * Centralised theme colour & subtle elevation hook.
 */
export function useThemeColors() {
  const theme = useColorScheme() ?? "light";
  const isDark = theme === "dark";
  const palette = Colors[theme];

  const cardShadow = Platform.select({
    ios: {
      shadowColor: isDark ? "#000000" : "#0F172A",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.24 : 0.04,
      shadowRadius: 8,
    },
    android: {
      elevation: isDark ? 2 : 1,
    },
    default: {},
  });

  const elevatedShadow = Platform.select({
    ios: {
      shadowColor: isDark ? "#000000" : "#0F172A",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: isDark ? 0.3 : 0.08,
      shadowRadius: 16,
    },
    android: {
      elevation: isDark ? 4 : 3,
    },
    default: {},
  });

  return {
    theme,
    isDark,
    bg: palette.background,
    surface: palette.surface,
    cardBg: palette.surface,
    elevatedBg: palette.surfaceElevated,
    fieldBg: palette.fieldBg,
    text: palette.text,
    textSecondary: palette.textSecondary,
    muted: palette.muted,
    tint: palette.tint,
    tintText: palette.tintText,
    tintSoft: palette.tintSoft,
    iconColor: palette.icon,
    borderCol: palette.border,
    borderStrong: palette.borderStrong,
    tabBarBg: palette.tabBarBg,
    btnTextColor: palette.btnText,
    success: palette.success,
    warning: palette.warning,
    danger: palette.danger,
    info: palette.info,
    cardShadow,
    elevatedShadow,
  };
}
