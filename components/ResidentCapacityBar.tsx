import React from "react";
import { StyleSheet, Text, View } from "react-native";

interface ResidentCapacityBarProps {
  used: number;
  total: number;
  tint: string;
  muted: string;
  isDark: boolean;
}

export default function ResidentCapacityBar({
  used,
  total,
  tint,
  muted,
  isDark,
}: ResidentCapacityBarProps) {
  const remaining = Math.max(0, total - used);
  const percentage = total > 0 ? Math.min(100, Math.max(0, (used / total) * 100)) : 0;
  const progressColor = percentage >= 80 ? "#ef4444" : tint;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.label, { color: muted }]}>Occupancy</Text>
        <Text style={[styles.count, { color: isDark ? "#e2e8f0" : "#1e293b" }]}>
          {used} / {total} slots
        </Text>
      </View>

      <View
        style={[
          styles.barContainer,
          { backgroundColor: isDark ? "#0f172a" : "#f1f5f9" },
        ]}
      >
        <View
          style={[
            styles.barFill,
            { width: `${percentage}%`, backgroundColor: progressColor },
          ]}
        />
      </View>

      <View style={styles.footer}>
        <Text style={[styles.remaining, { color: muted }]}>
          {remaining} slot{remaining !== 1 ? "s" : ""} remaining
        </Text>
        <Text style={[styles.percentage, { color: muted }]}>
          {Math.round(percentage)}%
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
  },
  count: {
    fontSize: 14,
    fontWeight: "600",
  },
  barContainer: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 4,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  remaining: {
    fontSize: 12,
    fontWeight: "500",
  },
  percentage: {
    fontSize: 12,
    fontWeight: "500",
  },
});
