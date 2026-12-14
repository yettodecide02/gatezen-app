import React from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  type TouchableOpacityProps,
} from "react-native";
import { Feather } from "@expo/vector-icons";

interface LoadingButtonProps extends TouchableOpacityProps {
  label: string;
  loadingLabel?: string;
  loading?: boolean;
  icon?: React.ComponentProps<typeof Feather>["name"];
  bgColor: string;
  textColor?: string;
  variant?: "solid" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
}

const SIZE: Record<
  string,
  { py: number; px: number; fs: number; is: number; gap: number; minH: number }
> = {
  sm: { py: 9, px: 14, fs: 13, is: 15, gap: 6, minH: 38 },
  md: { py: 13, px: 20, fs: 15, is: 18, gap: 8, minH: 48 },
  lg: { py: 15, px: 24, fs: 16, is: 20, gap: 10, minH: 54 },
};

export default function LoadingButton({
  label,
  loadingLabel,
  loading = false,
  icon,
  bgColor,
  textColor = "#ffffff",
  variant = "solid",
  size = "md",
  fullWidth = true,
  style,
  disabled,
  ...rest
}: LoadingButtonProps) {
  const sz = SIZE[size];
  const isDisabled = disabled || loading;
  const labelColor = variant === "solid" ? textColor : bgColor;

  const solidShadow =
    variant === "solid" && !isDisabled
      ? Platform.select({
          ios: {
            shadowColor: bgColor,
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.28,
            shadowRadius: 12,
          },
          android: { elevation: 3 },
          default: {},
        })
      : undefined;

  return (
    <TouchableOpacity
      activeOpacity={0.78}
      disabled={isDisabled}
      style={[
        styles.base,
        solidShadow,
        {
          minHeight: sz.minH,
          paddingVertical: sz.py,
          paddingHorizontal: sz.px,
          gap: sz.gap,
          backgroundColor: variant === "solid" ? bgColor : "transparent",
          borderWidth: variant === "outline" ? 1.5 : 0,
          borderColor: variant === "outline" ? bgColor : "transparent",
          alignSelf: fullWidth ? undefined : ("flex-start" as const),
          opacity: isDisabled ? 0.6 : 1,
        },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={labelColor} />
      ) : icon ? (
        <Feather name={icon} size={sz.is} color={labelColor} />
      ) : null}
      <Text
        style={[styles.label, { fontSize: sz.fs, color: labelColor }]}
        numberOfLines={1}
        ellipsizeMode="tail"
      >
        {loading ? (loadingLabel ?? label) : label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontWeight: "700",
    letterSpacing: 0.2,
    flexShrink: 1,
  },
});
