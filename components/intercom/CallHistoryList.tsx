// @ts-nocheck
import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useAppContext } from "@/contexts/AppContext";
import { fetchCallHistory } from "@/lib/intercom";
import type { CallHistoryFilter, CallHistoryItem, CallType } from "@/lib/intercom";
import { queryKeys } from "@/lib/queryKeys";

const FILTERS: { key: CallHistoryFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "missed", label: "Missed" },
  { key: "incoming", label: "Incoming" },
  { key: "outgoing", label: "Outgoing" },
];

const AVATAR_COLORS = [
  "#6366F1",
  "#3B82F6",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#14B8A6",
  "#F97316",
];

function avatarColor(name = "") {
  let h = 0;
  for (let i = 0; i < name.length; i++) h += name.charCodeAt(i);
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

function getInitials(name = "") {
  return (
    name
      .split(" ")
      .map((n) => n[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

function fmtDuration(sec: number) {
  if (!sec || sec <= 0) return "";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

function fmtTime(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();

  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (isToday) return time;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getDate() === yesterday.getDate() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getFullYear() === yesterday.getFullYear();
  if (isYesterday) return `Yesterday, ${time}`;

  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${time}`;
}

function getStatusMeta(item: CallHistoryItem, success: string, muted: string) {
  const isMissed =
    item.direction === "incoming" &&
    (item.status === "MISSED" || item.status === "INITIATED" || item.status === "BUSY");

  if (isMissed) {
    return {
      icon: "phone-missed" as const,
      color: "#EF4444",
      label: item.status === "BUSY" ? "Missed (Busy)" : "Missed",
    };
  }
  if (item.status === "REJECTED") {
    return {
      icon: item.direction === "incoming" ? ("phone-missed" as const) : ("phone-off" as const),
      color: "#EF4444",
      label: item.direction === "incoming" ? "Declined" : "No Answer",
    };
  }
  if (item.direction === "outgoing" && (item.status === "MISSED" || item.status === "INITIATED")) {
    return {
      icon: "phone-outgoing" as const,
      color: muted,
      label: "Unanswered",
    };
  }
  if (item.direction === "outgoing" && item.status === "BUSY") {
    return {
      icon: "phone-outgoing" as const,
      color: "#F59E0B",
      label: "Busy",
    };
  }
  const dur = fmtDuration(item.durationSec);
  return {
    icon:
      item.direction === "incoming"
        ? ("phone-incoming" as const)
        : ("phone-outgoing" as const),
    color: success,
    label: dur ? `${item.direction === "incoming" ? "Incoming" : "Outgoing"} · ${dur}` : item.direction === "incoming" ? "Incoming" : "Outgoing",
  };
}

interface CallHistoryListProps {
  onCallBack: (peer: CallHistoryItem["peer"], callType: CallType) => void;
  bottomPadding?: number;
}

export function CallHistoryList({
  onCallBack,
  bottomPadding = 24,
}: CallHistoryListProps) {
  const { cardBg, text, muted, tint, borderCol, success } = useThemeColors();
  const insets = useSafeAreaInsets();
  const { token, user } = useAppContext();
  const [filter, setFilter] = useState<CallHistoryFilter>("all");

  const {
    data: calls = [],
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: queryKeys.intercom.history(filter),
    queryFn: () => fetchCallHistory(token, filter),
    enabled: !!token,
    staleTime: 30_000,
  });

  const refreshing = isFetching && !isLoading;

  const resolveCallType = (item: CallHistoryItem): CallType => {
    if (user?.role === "GATEKEEPER") return "G2R";
    if (item.peer.role === "GATEKEEPER") return "R2G";
    return "R2R";
  };

  return (
    <View style={{ flex: 1 }}>
      {/* Filter chips */}
      <View
        style={{
          flexDirection: "row",
          gap: 8,
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: borderCol,
        }}
      >
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 16,
                backgroundColor: active ? tint : cardBg,
                borderWidth: 1,
                borderColor: active ? tint : borderCol,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "600",
                  color: active ? "#fff" : muted,
                }}
              >
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={tint} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => refetch()}
              tintColor={tint}
            />
          }
          contentContainerStyle={{
            padding: 16,
            gap: 8,
            paddingBottom: Math.max(insets.bottom, 10) + bottomPadding,
          }}
        >
          {calls.length === 0 ? (
            <View
              style={{
                padding: 40,
                alignItems: "center",
                backgroundColor: cardBg,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: borderCol,
                gap: 10,
              }}
            >
              <Feather
                name="clock"
                size={32}
                color={muted}
                style={{ opacity: 0.35 }}
              />
              <Text style={{ fontSize: 15, fontWeight: "600", color: text }}>
                No call history
              </Text>
              <Text style={{ fontSize: 13, color: muted, textAlign: "center" }}>
                {filter === "missed"
                  ? "You have no missed intercom calls."
                  : "Your recent intercom calls will appear here."}
              </Text>
            </View>
          ) : (
            calls.map((item) => {
              const color = avatarColor(item.peer.name ?? "");
              const meta = getStatusMeta(item, success, muted);
              const subParts = [
                item.peer.role === "GATEKEEPER" ? "Gatekeeper" : null,
                item.peer.blockName ? `Block ${item.peer.blockName}` : null,
                item.peer.unitNumber ? `Unit ${item.peer.unitNumber}` : null,
              ].filter(Boolean);

              return (
                <View
                  key={item.id}
                  style={{
                    backgroundColor: cardBg,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: borderCol,
                    flexDirection: "row",
                    alignItems: "center",
                    padding: 14,
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: color + "20",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: "700", color }}>
                      {getInitials(item.peer.name ?? "")}
                    </Text>
                  </View>

                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "600",
                        color: meta.color === "#EF4444" ? "#EF4444" : text,
                      }}
                      numberOfLines={1}
                    >
                      {item.peer.name || "Unknown"}
                    </Text>
                    {subParts.length > 0 && (
                      <Text
                        style={{ fontSize: 11, color: muted, marginTop: 1 }}
                        numberOfLines={1}
                      >
                        {subParts.join(" · ")}
                      </Text>
                    )}
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 5,
                        marginTop: 4,
                      }}
                    >
                      <Feather name={meta.icon} size={12} color={meta.color} />
                      <Text style={{ fontSize: 12, color: meta.color }}>
                        {meta.label}
                      </Text>
                      <Text style={{ fontSize: 11, color: muted }}>
                        · {fmtTime(item.startedAt)}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => onCallBack(item.peer, resolveCallType(item))}
                    style={({ pressed }) => ({
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      backgroundColor: success + "18",
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    <Feather name="phone" size={18} color={success} />
                  </Pressable>
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}
