import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface SubtypeSelectorProps {
  value: "OWNER" | "TENANT" | null;
  onChange: (subtype: "OWNER" | "TENANT") => void;
  tint: string;
  borderCol: string;
  textColor: string;
  isDark: boolean;
  cardBg: string;
}

export default function SubtypeSelector({
  value,
  onChange,
  tint,
  borderCol,
  textColor,
  isDark,
  cardBg,
}: SubtypeSelectorProps) {
  const subtypes = ["OWNER", "TENANT"] as const;

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: textColor }]}>Resident Subtype</Text>
      <View style={styles.chipGroup}>
        {subtypes.map((subtype) => {
          const isSelected = value === subtype;
          return (
            <TouchableOpacity
              key={subtype}
              onPress={() => onChange(subtype)}
              style={[
                styles.chip,
                {
                  backgroundColor: isSelected ? tint : cardBg,
                  borderColor: isSelected ? tint : borderCol,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color: isSelected ? (isDark ? "#000" : "#fff") : textColor,
                    fontWeight: isSelected ? "600" : "500",
                  },
                ]}
              >
                {subtype}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
  },
  chipGroup: {
    flexDirection: "row",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 14,
  },
});
