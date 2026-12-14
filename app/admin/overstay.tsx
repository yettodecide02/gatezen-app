// app/admin/overstay.tsx
import { Feather } from "@expo/vector-icons";
import axios from "axios";
import { router } from "expo-router";
import { useEffect, useState, type ComponentProps } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";

import ResponsiveGrid from "@/components/ResponsiveGrid";
import ScreenHeader from "@/components/ScreenHeader";
import { SkeletonCard, SkeletonStatCard } from "@/components/SkeletonLoader";
import Toast from "@/components/Toast";
import { useAppContext } from "@/contexts/AppContext";
import { useResponsive } from "@/hooks/useResponsive";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useToast } from "@/hooks/useToast";
import { config } from "@/lib/config";
import {
  DEFAULT_OVERSTAY_LIMITS,
  fetchOverstayLimits,
  formatDuration,
  type OverstayLimits,
} from "@/lib/overstayLimits";
import { fetchAdminVisitorLogByDate } from "@/lib/queries/admin";
import { queryKeys } from "@/lib/queryKeys";

type FeatherIconName = ComponentProps<typeof Feather>["name"];

interface VisitorRecord {
  id: string;
  name?: string;
  visitorType?: string;
  checkInAt?: string;
  checkOutAt?: string;
  contact?: string;
  vehicleNo?: string;
  user?: {
    name?: string;
    unit?: {
      number?: string;
    };
  };
}

const TYPE_META: Record<string, { label: string; icon: FeatherIconName }> = {
  DELIVERY: { label: "Delivery", icon: "package" },
  GUEST: { label: "Guest", icon: "user" },
  STAFF: { label: "Staff", icon: "briefcase" },
  CAB_AUTO: { label: "Cab/Auto", icon: "navigation" },
  OTHER: { label: "Visitor", icon: "users" },
};

function getOverstayMins(checkInAt?: string): number {
  if (!checkInAt) return 0;
  return Math.floor((Date.now() - new Date(checkInAt).getTime()) / 60000);
}

function getLimit(limits: OverstayLimits, type?: string): number {
  const key = type?.toUpperCase() as keyof OverstayLimits | undefined;
  return (key ? limits[key] : undefined) ?? limits.OTHER ?? DEFAULT_OVERSTAY_LIMITS.OTHER;
}

function isOverstay(visitor: VisitorRecord, limits: OverstayLimits): boolean {
  if (!visitor.checkInAt || visitor.checkOutAt) return false;
  return (
    getOverstayMins(visitor.checkInAt) > getLimit(limits, visitor.visitorType)
  );
}

function formatTime(d?: string): string {
  if (!d) return "—";
  return new Date(d).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function getUrgency(
  ovMins: number,
  limitMins: number,
  colors: ReturnType<typeof useThemeColors>,
) {
  const ratio = limitMins > 0 ? ovMins / limitMins : 1;
  if (ratio >= 3) {
    return {
      color: colors.danger,
      bg: colors.danger + "18",
      label: "Critical",
    };
  }
  if (ratio >= 1.5) {
    return {
      color: colors.warning,
      bg: colors.warning + "18",
      label: "High",
    };
  }
  return {
    color: colors.tintText,
    bg: colors.tintSoft,
    label: "Alert",
  };
}

function OverstayCard({
  visitor,
  limits,
  c,
  onDismiss,
}: {
  visitor: VisitorRecord;
  limits: OverstayLimits;
  c: ReturnType<typeof useThemeColors>;
  onDismiss: (id: string) => void;
}) {
  const type =
    TYPE_META[visitor.visitorType?.toUpperCase() ?? ""] || TYPE_META.OTHER;
  const totalMins = getOverstayMins(visitor.checkInAt);
  const limitMins = getLimit(limits, visitor.visitorType);
  const ovMins = Math.max(0, totalMins - limitMins);
  const urgency = getUrgency(ovMins, limitMins, c);

  return (
    <View
      style={[
        styles.card,
        c.cardShadow,
        {
          backgroundColor: c.cardBg,
          borderColor: c.borderCol,
          borderLeftWidth: 3,
          borderLeftColor: urgency.color,
        },
      ]}
    >
      {/* Top row */}
      <View style={styles.cardTop}>
        <View
          style={[
            styles.typeIcon,
            { backgroundColor: c.fieldBg, borderColor: c.borderCol },
          ]}
        >
          <Feather name={type.icon} size={17} color={c.textSecondary} />
        </View>

        <View style={styles.cardTitleCol}>
          <View style={styles.cardTitleRow}>
            <Text
              style={[styles.visitorName, { color: c.text }]}
              numberOfLines={1}
            >
              {visitor.name || "Visitor"}
            </Text>
            <View style={[styles.urgencyBadge, { backgroundColor: urgency.bg }]}>
              <Text style={[styles.urgencyText, { color: urgency.color }]}>
                {urgency.label}
              </Text>
            </View>
          </View>
          <Text style={[styles.typeLine, { color: c.muted }]} numberOfLines={2}>
            {type.label}
            {visitor.user?.name ? ` · Visiting ${visitor.user.name}` : ""}
            {visitor.user?.unit?.number
              ? ` · Unit ${visitor.user.unit.number}`
              : ""}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => onDismiss(visitor.id)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[
            styles.dismissBtn,
            { backgroundColor: c.fieldBg, borderColor: c.borderCol },
          ]}
        >
          <Feather name="x" size={14} color={c.muted} />
        </TouchableOpacity>
      </View>

      {/* Duration strip */}
      <View style={[styles.durationStrip, { backgroundColor: urgency.bg }]}>
        <Feather name="clock" size={13} color={urgency.color} />
        <Text style={[styles.durationText, { color: urgency.color }]}>
          Inside for{" "}
          <Text style={{ fontWeight: "700" }}>{formatDuration(totalMins)}</Text>
          {"  ·  "}Overstay:{" "}
          <Text style={{ fontWeight: "700" }}>{formatDuration(ovMins)}</Text>
          {"  ·  "}Limit: {formatDuration(limitMins)}
        </Text>
      </View>

      {/* Meta */}
      <View style={styles.metaRow}>
        <View style={styles.metaItem}>
          <Feather name="log-in" size={12} color={c.muted} />
          <Text style={[styles.metaText, { color: c.muted }]}>
            Checked in {formatTime(visitor.checkInAt)}
          </Text>
        </View>
        {visitor.contact ? (
          <View style={styles.metaItem}>
            <Feather name="phone" size={12} color={c.muted} />
            <Text style={[styles.metaText, { color: c.muted }]}>
              {visitor.contact}
            </Text>
          </View>
        ) : null}
        {visitor.vehicleNo ? (
          <View style={styles.metaItem}>
            <Feather name="truck" size={12} color={c.muted} />
            <Text style={[styles.metaText, { color: c.muted }]}>
              {visitor.vehicleNo}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function TabBtn({
  label,
  count,
  active,
  onPress,
  c,
}: {
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
  c: ReturnType<typeof useThemeColors>;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.tabBtn,
        {
          backgroundColor: active ? c.tint : c.surface,
          borderColor: active ? c.tint : c.borderCol,
        },
      ]}
    >
      <Text
        style={[
          styles.tabBtnText,
          { color: active ? c.btnTextColor : c.textSecondary },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {count > 0 && (
        <View
          style={[
            styles.tabCount,
            {
              backgroundColor: active
                ? "rgba(255,255,255,0.22)"
                : c.danger + "18",
            },
          ]}
        >
          <Text
            style={[
              styles.tabCountText,
              { color: active ? c.btnTextColor : c.danger },
            ]}
          >
            {count}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function AdminOverstayAlert() {
  const c = useThemeColors();
  const { horizontalPadding, contentMaxWidth, statColumns } = useResponsive();
  const insets = useSafeAreaInsets();

  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const [activeTab, setActiveTab] = useState("ALL");
  const [, setTicker] = useState(0);

  const { toast, showSuccess, showError, hideToast } = useToast();
  const { user, token } = useAppContext();

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmtLocal = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = fmtLocal(now);
  const weekAgo = new Date(now.getTime() - 7 * 86400000);
  const fromDate = fmtLocal(weekAgo);

  const {
    data: visitors = [],
    isLoading: loading,
    isFetching,
    refetch,
  } = useQuery<VisitorRecord[]>({
    queryKey: queryKeys.admin.visitorLogByDate(
      user?.communityId ?? "",
      fromDate,
      today,
    ),
    queryFn: () =>
      fetchAdminVisitorLogByDate(
        token,
        user!.communityId as string,
        fromDate,
        today,
      ),
    enabled: !!user?.communityId,
    staleTime: 2 * 60 * 1000,
  });

  const { data: limits = DEFAULT_OVERSTAY_LIMITS } = useQuery<OverstayLimits>({
    queryKey: ["admin", "overstayLimits"],
    queryFn: fetchOverstayLimits,
    staleTime: 30 * 60 * 1000,
  });

  const refreshing = isFetching && !loading;

  // Refresh elapsed minutes every 60s
  useEffect(() => {
    const id = setInterval(() => setTicker((t) => t + 1), 60000);
    return () => clearInterval(id);
  }, []);

  const handleDismiss = async (id: string) => {
    setDismissed((prev) => new Set([...prev, id]));
    try {
      await axios.post(
        `${config.backendUrl}/admin/overstay/${id}/dismiss`,
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );
      showSuccess("Alert dismissed");
      refetch();
    } catch {
      setDismissed((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      showError("Failed to dismiss alert");
    }
  };

  const allOverstays = visitors.filter(
    (v) => isOverstay(v, limits) && !dismissed.has(v.id),
  );

  const byType: Record<string, VisitorRecord[]> = {
    ALL: allOverstays,
    DELIVERY: allOverstays.filter((v) => v.visitorType === "DELIVERY"),
    GUEST: allOverstays.filter((v) => v.visitorType === "GUEST"),
    STAFF: allOverstays.filter((v) => v.visitorType === "STAFF"),
    CAB_AUTO: allOverstays.filter((v) => v.visitorType === "CAB_AUTO"),
  };

  const displayed = byType[activeTab] || allOverstays;
  const sorted = [...displayed].sort(
    (a, b) => getOverstayMins(b.checkInAt) - getOverstayMins(a.checkInAt),
  );

  const TABS = [
    { key: "ALL", label: "All" },
    { key: "DELIVERY", label: "Delivery" },
    { key: "GUEST", label: "Guests" },
    { key: "STAFF", label: "Staff" },
    { key: "CAB_AUTO", label: "Cab/Auto" },
  ];

  const headerRight = (
    <View style={styles.headerActions}>
      <Pressable
        onPress={() => router.push("/admin/overstay-settings")}
        accessibilityLabel="Configure overstay limits"
        style={({ pressed }) => [
          styles.headerIconBtn,
          {
            borderColor: c.borderCol,
            backgroundColor: pressed ? c.tintSoft : c.fieldBg,
          },
        ]}
      >
        <Feather name="sliders" size={16} color={c.tintText} />
      </Pressable>
      <Pressable
        onPress={() => refetch()}
        accessibilityLabel="Refresh overstay alerts"
        style={({ pressed }) => [
          styles.headerIconBtn,
          {
            borderColor: c.borderCol,
            backgroundColor: pressed ? c.tintSoft : c.fieldBg,
          },
        ]}
      >
        <Feather name="refresh-cw" size={16} color={c.tintText} />
      </Pressable>
    </View>
  );

  const filterBar = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ borderTopWidth: 1, borderTopColor: c.borderCol }}
      contentContainerStyle={{
        paddingHorizontal: horizontalPadding,
        paddingVertical: 10,
        gap: 8,
      }}
    >
      {TABS.map((tab) => (
        <TabBtn
          key={tab.key}
          label={tab.label}
          count={byType[tab.key]?.length || 0}
          active={activeTab === tab.key}
          onPress={() => setActiveTab(tab.key)}
          c={c}
        />
      ))}
    </ScrollView>
  );

  const stats = [
    {
      label: "Total Overstays",
      value: allOverstays.length,
      icon: "alert-circle" as FeatherIconName,
      accent: allOverstays.length > 0 ? c.danger : c.text,
      iconBg: allOverstays.length > 0 ? c.danger + "18" : c.fieldBg,
    },
    {
      label: "Delivery",
      value: byType.DELIVERY.length,
      icon: "package" as FeatherIconName,
      accent: c.tintText,
      iconBg: c.tintSoft,
    },
    {
      label: "Guests",
      value: byType.GUEST.length,
      icon: "user" as FeatherIconName,
      accent: c.tintText,
      iconBg: c.tintSoft,
    },
    {
      label: "Staff",
      value: byType.STAFF.length,
      icon: "briefcase" as FeatherIconName,
      accent: c.warning,
      iconBg: c.warning + "18",
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <ScreenHeader
        title="Overstay Alerts"
        subtitle={
          loading
            ? "Checking active visitors..."
            : `${allOverstays.length} active alert${allOverstays.length !== 1 ? "s" : ""}`
        }
        rightElement={headerRight}
        bottomContent={filterBar}
      />

      {loading ? (
        <ScrollView
          contentContainerStyle={{
            padding: horizontalPadding,
            paddingBottom: insets.bottom + 32,
          }}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.contentInner,
              { maxWidth: contentMaxWidth, alignSelf: "center" },
            ]}
          >
            <ResponsiveGrid columns={statColumns} gap={10}>
              <SkeletonStatCard />
              <SkeletonStatCard />
              <SkeletonStatCard />
              <SkeletonStatCard />
            </ResponsiveGrid>
            <SkeletonCard />
            <SkeletonCard />
          </View>
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: horizontalPadding,
            paddingTop: 14,
            paddingBottom: insets.bottom + 32,
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => refetch()}
              tintColor={c.tint}
            />
          }
        >
          <View
            style={[
              styles.contentInner,
              { maxWidth: contentMaxWidth, alignSelf: "center" },
            ]}
          >
            {/* Summary strip */}
            {allOverstays.length > 0 && (
              <View
                style={[
                  styles.summaryStrip,
                  {
                    backgroundColor: c.warning + "14",
                    borderColor: c.warning + "45",
                  },
                ]}
              >
                <Feather name="alert-triangle" size={16} color={c.warning} />
                <Text style={[styles.summaryText, { color: c.text }]}>
                  {[
                    byType.DELIVERY.length > 0
                      ? `${byType.DELIVERY.length} delivery`
                      : "",
                    byType.GUEST.length > 0
                      ? `${byType.GUEST.length} guest`
                      : "",
                    byType.STAFF.length > 0
                      ? `${byType.STAFF.length} staff`
                      : "",
                    byType.CAB_AUTO.length > 0
                      ? `${byType.CAB_AUTO.length} cab`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}{" "}
                  overstaying right now
                </Text>
              </View>
            )}

            {/* KPI 2x2 grid */}
            <ResponsiveGrid columns={statColumns} gap={10}>
              {stats.map((s) => (
                <View
                  key={s.label}
                  style={[
                    styles.statCard,
                    c.cardShadow,
                    { backgroundColor: c.cardBg, borderColor: c.borderCol },
                  ]}
                >
                  <View style={styles.statTopRow}>
                    <View
                      style={[styles.statIcon, { backgroundColor: s.iconBg }]}
                    >
                      <Feather name={s.icon} size={15} color={s.accent} />
                    </View>
                    <Text style={[styles.statValue, { color: c.text }]}>
                      {s.value}
                    </Text>
                  </View>
                  <Text
                    style={[styles.statLabel, { color: c.muted }]}
                    numberOfLines={1}
                  >
                    {s.label}
                  </Text>
                </View>
              ))}
            </ResponsiveGrid>

            {/* Configured overstay limits summary */}
            <TouchableOpacity
              onPress={() => router.push("/admin/overstay-settings")}
              activeOpacity={0.78}
              style={[
                styles.limitsCard,
                c.cardShadow,
                { backgroundColor: c.cardBg, borderColor: c.borderCol },
              ]}
            >
              <View style={styles.limitsHeaderRow}>
                <View
                  style={[styles.limitsIconWrap, { backgroundColor: c.tintSoft }]}
                >
                  <Feather name="sliders" size={14} color={c.tintText} />
                </View>
                <Text style={[styles.limitsTitle, { color: c.text }]}>
                  Overstay Limits
                </Text>
                <View style={{ flex: 1 }} />
                <View
                  style={[
                    styles.editChip,
                    { backgroundColor: c.fieldBg, borderColor: c.borderCol },
                  ]}
                >
                  <Feather name="edit-2" size={11} color={c.tintText} />
                  <Text style={[styles.editChipText, { color: c.tintText }]}>
                    Edit Limits
                  </Text>
                </View>
              </View>
              <View style={styles.limitChipsWrap}>
                {Object.entries(limits).map(([type, mins]) => {
                  const cfg = TYPE_META[type] || TYPE_META.OTHER;
                  return (
                    <View
                      key={type}
                      style={[
                        styles.limitChip,
                        { backgroundColor: c.fieldBg, borderColor: c.borderCol },
                      ]}
                    >
                      <Feather name={cfg.icon} size={11} color={c.tintText} />
                      <Text
                        style={[
                          styles.limitChipText,
                          { color: c.textSecondary },
                        ]}
                      >
                        {cfg.label}:{" "}
                        <Text style={{ color: c.text, fontWeight: "700" }}>
                          {formatDuration(mins)}
                        </Text>
                      </Text>
                    </View>
                  );
                })}
              </View>
            </TouchableOpacity>

            {/* Overstay alerts list */}
            {sorted.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  c.cardShadow,
                  { backgroundColor: c.cardBg, borderColor: c.borderCol },
                ]}
              >
                <View
                  style={[
                    styles.emptyIcon,
                    { backgroundColor: c.success + "1A" },
                  ]}
                >
                  <Feather name="check-circle" size={30} color={c.success} />
                </View>
                <Text style={[styles.emptyTitle, { color: c.text }]}>
                  All Clear!
                </Text>
                <Text style={[styles.emptyDesc, { color: c.muted }]}>
                  {activeTab === "ALL"
                    ? "No visitors have exceeded their allowed time."
                    : `No ${(TYPE_META[activeTab]?.label ?? activeTab).toLowerCase()} overstays right now.`}
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {sorted.map((visitor) => (
                  <OverstayCard
                    key={visitor.id}
                    visitor={visitor}
                    limits={limits}
                    c={c}
                    onDismiss={handleDismiss}
                  />
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      )}

      <Toast {...toast} onHide={hideToast} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  contentInner: {
    width: "100%",
    gap: 12,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  tabBtnText: { fontSize: 13, fontWeight: "600" },
  tabCount: { paddingHorizontal: 7, paddingVertical: 1.5, borderRadius: 10 },
  tabCountText: { fontSize: 10.5, fontWeight: "700" },
  summaryStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  summaryText: { fontSize: 13, fontWeight: "600", flex: 1 },
  statCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  statTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  statLabel: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  limitsCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  limitsHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  limitsIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  limitsTitle: { fontSize: 14.5, fontWeight: "700" },
  editChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  editChipText: { fontSize: 11.5, fontWeight: "600" },
  limitChipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  limitChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  limitChipText: { fontSize: 11.5, fontWeight: "500" },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  typeIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  visitorName: { fontSize: 15, fontWeight: "700", flexShrink: 1 },
  typeLine: { fontSize: 12, marginTop: 2, lineHeight: 17 },
  urgencyBadge: { paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 6 },
  urgencyText: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  dismissBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  durationStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  durationText: { fontSize: 12, fontWeight: "500", flex: 1 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12 },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 36,
    alignItems: "center",
    gap: 10,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: { fontSize: 17, fontWeight: "700" },
  emptyDesc: { fontSize: 13, textAlign: "center", lineHeight: 19 },
});
