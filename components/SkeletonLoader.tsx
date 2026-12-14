/**
 * Skeleton loading placeholders that pulse with a shimmer effect.
 */
import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useThemeColors } from "@/hooks/useThemeColors";

interface SkeletonProps {
  width?: number | `${number}%` | "100%";
  height?: number;
  borderRadius?: number;
  style?: object;
}

export function Skeleton({
  width = "100%",
  height = 16,
  borderRadius = 8,
  style,
}: SkeletonProps) {
  const shimmer = useRef(new Animated.Value(0.45)).current;
  const { isDark } = useThemeColors();
  const shine = isDark ? "#1E293B" : "#E2E8F0";

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [shimmer]);

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: shine,
          opacity: shimmer,
        },
        style,
      ]}
    />
  );
}

export function SkeletonCard() {
  const { cardBg, borderCol } = useThemeColors();
  return (
    <View
      style={[s.card, { backgroundColor: cardBg, borderColor: borderCol }]}
    >
      <View style={s.row}>
        <Skeleton width={44} height={44} borderRadius={12} />
        <View style={{ flex: 1, gap: 7, marginLeft: 12 }}>
          <Skeleton height={14} width="55%" />
          <Skeleton height={11} width="35%" />
        </View>
      </View>
      <Skeleton height={12} style={{ marginTop: 12 }} />
      <Skeleton height={12} width="75%" style={{ marginTop: 6 }} />
    </View>
  );
}

export function SkeletonListItem() {
  const { cardBg, borderCol } = useThemeColors();
  return (
    <View
      style={[s.listItem, { backgroundColor: cardBg, borderColor: borderCol }]}
    >
      <Skeleton width={44} height={44} borderRadius={22} />
      <View style={{ flex: 1, gap: 6, marginLeft: 12 }}>
        <Skeleton height={14} width="50%" />
        <Skeleton height={11} width="32%" />
      </View>
      <Skeleton width={56} height={24} borderRadius={12} />
    </View>
  );
}

export function SkeletonStatCard({ style }: { style?: object }) {
  const { cardBg, borderCol } = useThemeColors();
  return (
    <View
      style={[
        s.statCard,
        { backgroundColor: cardBg, borderColor: borderCol },
        style,
      ]}
    >
      <View style={s.statTop}>
        <Skeleton width={38} height={38} borderRadius={12} />
        <Skeleton height={24} width={42} borderRadius={8} />
      </View>
      <Skeleton height={12} width="70%" style={{ marginTop: 12 }} />
    </View>
  );
}

const s = StyleSheet.create({
  card: { padding: 16, borderRadius: 16, borderWidth: 1, marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center" },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  statCard: { padding: 15, borderRadius: 18, borderWidth: 1 },
  statTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
