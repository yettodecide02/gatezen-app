// @ts-nocheck
import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { useQuery } from "@tanstack/react-query";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useResponsive } from "@/hooks/useResponsive";
import { useAppContext } from "@/contexts/AppContext";
import { queryKeys } from "@/lib/queryKeys";
import { fetchResidentPackages } from "@/lib/queries/resident";
import Toast from "@/components/Toast";
import ScreenHeader from "@/components/ScreenHeader";
import { useToast } from "@/hooks/useToast";

const STATUS_COLORS = {
  PENDING: "#F59E0B",
  PICKED: "#10B981",
  DELIVERED: "#3B82F6",
  RETURNED: "#EF4444",
};
const STATUS_LABELS = {
  PENDING: "PENDING",
  PICKED: "PICKED",
  DELIVERED: "DELIVERED",
  RETURNED: "RETURNED",
};

export default function MyPackages() {
  const insets = useSafeAreaInsets();
  const {
    bg,
    cardBg,
    fieldBg,
    text,
    muted,
    tint,
    tintText,
    tintSoft,
    borderCol,
    btnTextColor,
    cardShadow,
  } = useThemeColors();
  const { isCompact, horizontalPadding, contentMaxWidth, modalMaxWidth } =
    useResponsive();

  const [dateRange, setDateRange] = useState({
    from: new Date(Date.now() - 30 * 864e5),
    to: new Date(),
  });
  const [iosPickerMode, setIosPickerMode] = useState<null | "from" | "to">(
    null,
  );
  const [expandedId, setExpandedId] = useState(null);
  const { toast, hideToast } = useToast();

  const { user, token } = useAppContext();
  const fromStr = dateRange.from.toISOString().split("T")[0];
  const toStr = dateRange.to.toISOString().split("T")[0];

  const {
    data: packages = [],
    isLoading: loading,
    isFetching,
    refetch: load,
  } = useQuery({
    queryKey: queryKeys.resident.packages(
      user?.id ?? "",
      user?.communityId ?? "",
      fromStr,
      toStr,
    ),
    queryFn: () =>
      fetchResidentPackages(
        token,
        user!.id,
        user!.communityId as string,
        fromStr,
        toStr,
      ),
    enabled: !!user?.id && !!user?.communityId,
    staleTime: 3 * 60 * 1000,
  });

  const fmtShort = (d) =>
    new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });

  const stats = {
    total: packages.length,
    pending: packages.filter((p) => p.status === "PENDING").length,
    collected: packages.filter((p) => p.status === "PICKED").length,
  };

  const bottomClearance = Math.max(insets.bottom, 10) + 92;

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <ScreenHeader
        title="My Packages"
        subtitle="Delivery history & parcel photos"
        showBack={false}
        icon="package"
        rightElement={
          <Pressable
            onPress={() => load()}
            disabled={loading}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: tintSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {loading || isFetching ? (
              <ActivityIndicator size="small" color={tintText} />
            ) : (
              <Feather name="refresh-cw" size={16} color={tintText} />
            )}
          </Pressable>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !loading}
            onRefresh={() => load()}
            tintColor={tintText}
          />
        }
        contentContainerStyle={{
          paddingHorizontal: horizontalPadding,
          paddingTop: 16,
          paddingBottom: bottomClearance,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: contentMaxWidth, gap: 14 }}>
          {/* Date filter */}
          <View
            style={[
              cardShadow,
              {
                backgroundColor: cardBg,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: borderCol,
                padding: 14,
                gap: 10,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 11.5,
                color: muted,
                fontWeight: "700",
                textTransform: "uppercase",
                letterSpacing: 0.7,
              }}
            >
              Date Range
            </Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                flexWrap: isCompact ? "wrap" : "nowrap",
              }}
            >
              <Pressable
                onPress={() => {
                  if (Platform.OS === "android") {
                    DateTimePickerAndroid.open({
                      value: dateRange.from,
                      mode: "date",
                      maximumDate: dateRange.to,
                      onChange: (e, d) => {
                        if (e.type === "set" && d)
                          setDateRange((p) => ({ ...p, from: d }));
                      },
                    });
                  } else {
                    setIosPickerMode("from");
                  }
                }}
                style={{
                  flex: 1,
                  minWidth: 105,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 7,
                  backgroundColor: fieldBg,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: borderCol,
                  paddingHorizontal: 11,
                  paddingVertical: 10,
                }}
              >
                <Feather name="calendar" size={14} color={muted} />
                <Text
                  style={{ flex: 1, minWidth: 0, fontSize: 13, color: text, fontWeight: "500" }}
                  numberOfLines={1}
                >
                  {fmtShort(dateRange.from)}
                </Text>
              </Pressable>

              <Text style={{ color: muted, fontSize: 12, fontWeight: "600" }}>
                to
              </Text>

              <Pressable
                onPress={() => {
                  if (Platform.OS === "android") {
                    DateTimePickerAndroid.open({
                      value: dateRange.to,
                      mode: "date",
                      minimumDate: dateRange.from,
                      maximumDate: new Date(),
                      onChange: (e, d) => {
                        if (e.type === "set" && d)
                          setDateRange((p) => ({ ...p, to: d }));
                      },
                    });
                  } else {
                    setIosPickerMode("to");
                  }
                }}
                style={{
                  flex: 1,
                  minWidth: 105,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 7,
                  backgroundColor: fieldBg,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: borderCol,
                  paddingHorizontal: 11,
                  paddingVertical: 10,
                }}
              >
                <Feather name="calendar" size={14} color={muted} />
                <Text
                  style={{ flex: 1, minWidth: 0, fontSize: 13, color: text, fontWeight: "500" }}
                  numberOfLines={1}
                >
                  {fmtShort(dateRange.to)}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => load()}
                style={({ pressed }) => ({
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: tint,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.8 : 1,
                  flexShrink: 0,
                  width: isCompact ? "100%" : undefined,
                })}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "700",
                    color: btnTextColor,
                  }}
                >
                  Apply
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Stats */}
          <View style={{ flexDirection: "row", gap: 10 }}>
            {[
              { label: "Total", value: stats.total, color: tintText },
              { label: "Pending", value: stats.pending, color: "#F59E0B" },
              { label: "Collected", value: stats.collected, color: "#10B981" },
            ].map((s) => (
              <View
                key={s.label}
                style={[
                  cardShadow,
                  {
                    flex: 1,
                    minWidth: 0,
                    backgroundColor: cardBg,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: borderCol,
                    paddingVertical: 13,
                    paddingHorizontal: 8,
                    alignItems: "center",
                  },
                ]}
              >
                <Text
                  style={{ fontSize: 22, fontWeight: "800", color: s.color }}
                >
                  {s.value}
                </Text>
                <Text
                  style={{
                    fontSize: 11.5,
                    color: muted,
                    fontWeight: "600",
                    marginTop: 2,
                  }}
                  numberOfLines={1}
                >
                  {s.label}
                </Text>
              </View>
            ))}
          </View>

          {/* List */}
          {loading ? (
            <View style={{ alignItems: "center", paddingVertical: 48 }}>
              <ActivityIndicator size="large" color={tintText} />
            </View>
          ) : packages.length === 0 ? (
            <View
              style={[
                cardShadow,
                {
                  backgroundColor: cardBg,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: borderCol,
                  alignItems: "center",
                  paddingVertical: 44,
                  paddingHorizontal: 20,
                  gap: 10,
                },
              ]}
            >
              <View
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 18,
                  backgroundColor: tintSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="package" size={24} color={tintText} />
              </View>
              <Text style={{ fontSize: 16, fontWeight: "700", color: text }}>
                No Packages
              </Text>
              <Text
                style={{ fontSize: 13, color: muted, textAlign: "center" }}
              >
                No deliveries found for this date range.
              </Text>
            </View>
          ) : (
            packages.map((pkg) => {
              const sc = STATUS_COLORS[pkg.status] || muted;
              const isExpanded = expandedId === pkg.id;
              return (
                <Pressable
                  key={pkg.id}
                  onPress={() => setExpandedId(isExpanded ? null : pkg.id)}
                  style={({ pressed }) => [
                    cardShadow,
                    {
                      backgroundColor: cardBg,
                      borderRadius: 18,
                      borderWidth: 1,
                      borderColor: isExpanded ? tint + "70" : borderCol,
                      opacity: pressed ? 0.92 : 1,
                      overflow: "hidden",
                    },
                  ]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      padding: 14,
                    }}
                  >
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 13,
                        backgroundColor: sc + "1A",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <Feather name="package" size={20} color={sc} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: "700",
                          color: text,
                        }}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {pkg.name || "Package"}
                      </Text>
                      <Text
                        style={{ fontSize: 12, color: muted, marginTop: 2 }}
                        numberOfLines={1}
                      >
                        {pkg.image ? "Tap to view photo" : "No photo"}
                      </Text>
                    </View>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        flexShrink: 0,
                      }}
                    >
                      <View
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 8,
                          backgroundColor: sc + "1E",
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: "800",
                            color: sc,
                          }}
                        >
                          {STATUS_LABELS[pkg.status] || pkg.status}
                        </Text>
                      </View>
                      <Feather
                        name={isExpanded ? "chevron-up" : "chevron-down"}
                        size={16}
                        color={muted}
                      />
                    </View>
                  </View>
                  {isExpanded && (
                    <View
                      style={{
                        borderTopWidth: 1,
                        borderTopColor: borderCol,
                        padding: 14,
                      }}
                    >
                      {pkg.image ? (
                        <Image
                          source={{ uri: pkg.image }}
                          style={{
                            width: "100%",
                            height: 210,
                            borderRadius: 12,
                          }}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={{
                            height: 104,
                            borderRadius: 12,
                            backgroundColor: fieldBg,
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 6,
                          }}
                        >
                          <Feather name="image" size={24} color={muted} />
                          <Text style={{ fontSize: 12, color: muted }}>
                            No photo available
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                </Pressable>
              );
            })
          )}
        </View>
      </ScrollView>

      {Platform.OS === "ios" && iosPickerMode !== null && (
        <Modal
          visible
          transparent
          animationType="slide"
          onRequestClose={() => setIosPickerMode(null)}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: "rgba(2,6,23,0.55)",
              justifyContent: "flex-end",
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: modalMaxWidth,
                backgroundColor: cardBg,
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                padding: 16,
                paddingBottom: Math.max(insets.bottom, 16) + 12,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <Text style={{ fontSize: 16, fontWeight: "700", color: text }}>
                  {iosPickerMode === "from" ? "From Date" : "To Date"}
                </Text>
                <Pressable onPress={() => setIosPickerMode(null)}>
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: "700",
                      color: tintText,
                    }}
                  >
                    Done
                  </Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={iosPickerMode === "from" ? dateRange.from : dateRange.to}
                mode="date"
                display="spinner"
                minimumDate={
                  iosPickerMode === "to" ? dateRange.from : undefined
                }
                maximumDate={
                  iosPickerMode === "from" ? dateRange.to : new Date()
                }
                onChange={(_e, d) => {
                  if (d) {
                    setDateRange((p) => ({
                      ...p,
                      [iosPickerMode]: d,
                    }));
                  }
                }}
              />
            </View>
          </View>
        </Modal>
      )}

      <Toast {...toast} onHide={hideToast} />
    </View>
  );
}
