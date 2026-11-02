import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";

interface ResidencyGroupCardProps {
  group: {
    id: string;
    name: string | null;
    groupType: string;
    primaryResidentId: string | null;
    members?: Array<{
      id: string;
      name: string;
      email: string;
      isPrimaryContact: boolean;
      isMinor: boolean;
    }>;
  };
  cardBg: string;
  borderCol: string;
  textColor: string;
  muted: string;
  tint: string;
  isDark: boolean;
}

export default function ResidencyGroupCard({
  group,
  cardBg,
  borderCol,
  textColor,
  muted,
  tint,
  isDark,
}: ResidencyGroupCardProps) {
  const [expanded, setExpanded] = useState(false);

  if (!group) {
    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: cardBg,
            borderColor: borderCol,
          },
        ]}
      >
        <Text style={[styles.noGroup, { color: muted }]}>
          No ownership group assigned
        </Text>
      </View>
    );
  }

  const displayName = group.name || `Unit Ownership Group`;
  const memberCount = group.members?.length || 0;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: cardBg,
          borderColor: borderCol,
        },
      ]}
    >
      <TouchableOpacity
        style={styles.header}
        onPress={() => setExpanded(!expanded)}
      >
        <View style={styles.titleSection}>
          <Text style={[styles.title, { color: textColor }]} numberOfLines={1}>
            {displayName}
          </Text>
          <Text style={[styles.subtext, { color: muted }]}>
            {memberCount} member{memberCount !== 1 ? "s" : ""}
          </Text>
        </View>
        <Feather
          name={expanded ? "chevron-up" : "chevron-down"}
          size={20}
          color={tint}
          style={styles.chevron}
        />
      </TouchableOpacity>

      {expanded && group.members && group.members.length > 0 && (
        <View style={[styles.membersList, { borderTopColor: borderCol }]}>
          {group.members.map((member) => (
            <View key={member.id} style={styles.memberItem}>
              <View style={styles.memberInfo}>
                <Text style={[styles.memberName, { color: textColor }]}>
                  {member.name}
                </Text>
                <Text style={[styles.memberEmail, { color: muted }]}>
                  {member.email}
                </Text>
              </View>
              <View style={styles.badges}>
                {member.isPrimaryContact && (
                  <View
                    style={[styles.badge, { backgroundColor: `${tint}20` }]}
                  >
                    <Text style={[styles.badgeText, { color: tint }]}>
                      Primary
                    </Text>
                  </View>
                )}
                {member.isMinor && (
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: isDark
                          ? "rgba(249, 115, 22, 0.1)"
                          : "rgba(249, 115, 22, 0.1)",
                      },
                    ]}
                  >
                    <Text style={[styles.badgeText, { color: "#f97316" }]}>
                      Minor
                    </Text>
                  </View>
                )}
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  noGroup: {
    fontSize: 14,
    fontStyle: "italic",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  titleSection: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 4,
  },
  subtext: {
    fontSize: 12,
    fontWeight: "500",
  },
  chevron: {
    marginLeft: 8,
  },
  membersList: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 10,
  },
  memberItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 2,
  },
  memberEmail: {
    fontSize: 12,
  },
  badges: {
    flexDirection: "row",
    gap: 6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
});
