// @ts-nocheck
import { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useThemeColors } from "@/hooks/useThemeColors";
import Toast from "@/components/Toast";
import { useToast } from "@/hooks/useToast";
import { useAppContext } from "@/contexts/AppContext";
import { queryKeys } from "@/lib/queryKeys";
import { adminResidentAction, fetchAdminResidents } from "@/lib/queries/admin";

// ─── Status pill helper ─────────────────────────────
function statusPill(status, colors) {
  const s = status?.toUpperCase();
  if (s === "APPROVED")
    return {
      bg: colors.success + "1F",
      text: colors.isDark ? colors.success : "#065F46",
      label: "Approved",
    };
  if (s === "PENDING")
    return {
      bg: colors.warning + "1F",
      text: colors.isDark ? colors.warning : "#92400E",
      label: "Pending",
    };
  if (s === "REJECTED")
    return {
      bg: colors.danger + "1F",
      text: colors.isDark ? colors.danger : "#991B1B",
      label: "Rejected",
    };
  return {
    bg: colors.muted + "1F",
    text: colors.muted,
    label: status || "Unknown",
  };
}

// ─── Resident Card ───────────────────────────────────
function ResidentCard({
  resident,
  onAction,
  showActions = false,
  colors,
}) {
  const {
    cardBg,
    text: textColor,
    muted,
    tintText,
    tintSoft,
    borderCol,
    btnTextColor,
    success,
    danger,
  } = colors;
  const pill = statusPill(resident.status, colors);
  const subtypeLabel = resident.residentSubtype
    ? `${resident.residentSubtype.charAt(0)}${resident.residentSubtype
        .slice(1)
        .toLowerCase()}`
    : null;
  const initials = resident.name
    ?.split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const canApprove =
    showActions &&
    (resident.status === "PENDING" || resident.status === "REJECTED");
  const canReject = showActions && resident.status === "PENDING";

  return (
    <View
      style={[
        styles.residentCard,
        {
          backgroundColor: cardBg,
          borderColor: borderCol,
        },
      ]}
    >
      <View style={styles.residentRow}>
        <View style={[styles.avatar, { backgroundColor: tintSoft }]}>
          <Text style={[styles.avatarText, { color: tintText }]}>
            {initials}
          </Text>
        </View>
        <View style={styles.residentInfo}>
          <Text style={[styles.residentName, { color: textColor }]}>
            {resident.name}
          </Text>
          <Text style={[styles.residentMeta, { color: muted }]}>
            {resident.email}
          </Text>
          {(resident.phone || resident.phoneNumber) && (
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <Feather name="phone" size={11} color={muted} />
              <Text style={[styles.residentMeta, { color: muted }]}>
                {resident.phone || resident.phoneNumber}
              </Text>
            </View>
          )}
          <Text style={[styles.residentMeta, { color: muted }]}>
            Joined {new Date(resident.createdAt).toLocaleDateString()}
          </Text>
          <View style={styles.metaPillRow}>
            {subtypeLabel && (
              <View style={[styles.metaPill, { backgroundColor: tintSoft }]}>
                <Text style={[styles.metaPillText, { color: tintText }]}>
                  {subtypeLabel}
                </Text>
              </View>
            )}
            {resident.isPrimaryContact && (
              <View
                style={[
                  styles.metaPill,
                  { backgroundColor: success + "1F" },
                ]}
              >
                <Text style={[styles.metaPillText, { color: success }]}>
                  Primary
                </Text>
              </View>
            )}
          </View>
          {resident.unit && (
            <Text style={[styles.residentMeta, { color: muted }]}>
              Unit: {resident.unit?.number}
            </Text>
          )}
        </View>
        <View style={[styles.statusPill, { backgroundColor: pill.bg }]}>
          <Text style={[styles.statusPillText, { color: pill.text }]}>
            {pill.label}
          </Text>
        </View>
      </View>
      {(canApprove || canReject) && (
        <View style={[styles.residentBtns, { borderTopColor: borderCol }]}>
          {canApprove && (
            <TouchableOpacity
              style={[styles.approveBtn, { backgroundColor: success }]}
              onPress={() => onAction(resident.id, "approve")}
            >
              <Feather name="check" size={13} color={btnTextColor} />
              <Text style={[styles.approveBtnText, { color: btnTextColor }]}>
                Approve
              </Text>
            </TouchableOpacity>
          )}
          {canReject && (
            <TouchableOpacity
              style={[styles.rejectBtn, { backgroundColor: danger }]}
              onPress={() => onAction(resident.id, "reject")}
            >
              <Feather name="x" size={13} color={btnTextColor} />
              <Text style={[styles.rejectBtnText, { color: btnTextColor }]}>
                Reject
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

// ─── Stat Card ───────────────────────────────────────
function StatCard({
  icon,
  title,
  value,
  color,
  cardBg,
  borderCol,
  textColor,
  muted,
}) {
  return (
    <View
      style={[
        styles.statCard,
        {
          backgroundColor: cardBg,
          borderColor: borderCol,
        },
      ]}
    >
      <View style={[styles.statIconWrap, { backgroundColor: `${color}1A` }]}>
        <Feather name={icon} size={16} color={color} />
      </View>
      <Text style={[styles.statValue, { color: textColor }]}>{value}</Text>
      <Text style={[styles.statTitle, { color: muted }]}>{title}</Text>
    </View>
  );
}

export default function AdminResidents() {
  const colors = useThemeColors();
  const {
    bg,
    cardBg,
    text: textColor,
    muted,
    tint,
    tintText,
    tintSoft,
    borderCol,
    btnTextColor,
    success,
    warning,
    danger,
  } = colors;
  const insets = useSafeAreaInsets();

  const { token, communityId } = useAppContext();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("all");

  const { toast, showError, showSuccess, hideToast } = useToast();

  const {
    data: residents = [],
    isLoading: loading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.residents(communityId ?? ""),
    queryFn: () => fetchAdminResidents(token, communityId),
    enabled: !!communityId,
    staleTime: 10 * 60 * 1000,
  });

  const refreshing = isFetching && !loading;

  const residentActionMutation = useMutation({
    mutationFn: ({ userId, action }) =>
      adminResidentAction(token, userId, action, communityId),
    onSuccess: (_, { action }) => {
      showSuccess(
        `Resident ${action === "approve" ? "approved" : "rejected"} successfully.`,
      );
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.residents(communityId ?? ""),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.dashboard(communityId ?? ""),
      });
    },
    onError: (_, { action }) =>
      showError(`Failed to ${action} resident. Please try again.`),
  });

  const handleResidentAction = (userId, action) => {
    residentActionMutation.mutate({ userId, action });
  };

  const getFilteredResidents = () => {
    switch (activeTab) {
      case "pending":
        return residents.filter((r) => r.status === "PENDING");
      case "approved":
        return residents.filter((r) => r.status === "APPROVED");
      case "rejected":
        return residents.filter((r) => r.status === "REJECTED");
      default:
        return residents;
    }
  };

  const getStats = () => {
    const pending = residents.filter((r) => r.status === "PENDING").length;
    const approved = residents.filter((r) => r.status === "APPROVED").length;
    const rejected = residents.filter((r) => r.status === "REJECTED").length;
    return { total: residents.length, pending, approved, rejected };
  };

  const stats = getStats();
  const filteredResidents = getFilteredResidents();

  const tabs = [
    { key: "all", label: "All Residents", count: stats.total },
    { key: "pending", label: "Pending", count: stats.pending },
    { key: "approved", label: "Approved", count: stats.approved },
    { key: "rejected", label: "Rejected", count: stats.rejected },
  ];

  if (loading) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: bg,
            alignItems: "center",
            justifyContent: "center",
          },
        ]}
      >
        <View style={[styles.loadingIcon, { backgroundColor: `${tint}15` }]}>
          <Feather name="users" size={28} color={tint} />
        </View>
        <Text style={[styles.loadingText, { color: muted }]}>
          Loading residents...
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      {/* Header */}
      <View
        style={[
          styles.headerBar,
          {
            paddingTop: Math.max(insets.top, 20),
            borderBottomColor: borderCol,
            backgroundColor: bg,
          },
        ]}
      >
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[styles.backBtn, { borderColor: borderCol }]}
          >
            <Feather name="arrow-left" size={18} color={textColor} />
          </TouchableOpacity>
          <View>
            <Text style={[styles.pageTitle, { color: textColor }]}>
              Residents
            </Text>
            <Text style={[styles.pageSub, { color: muted }]}>
              Manage community residents
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={() => router.push({ pathname: "/admin/add-member" })}
          style={[styles.addBtn, { backgroundColor: tint }]}
          activeOpacity={0.8}
          accessibilityLabel="Add resident"
        >
          <Feather name="user-plus" size={16} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => refetch()}
            tintColor={tint}
          />
        }
      >
        <View style={styles.content}>
          {/* Stats */}
          <View style={styles.statsGrid}>
            <StatCard
              icon="users"
              title="Total"
              value={stats.total}
              color={tintText}
              cardBg={cardBg}
              borderCol={borderCol}
              textColor={textColor}
              muted={muted}
            />
            <StatCard
              icon="clock"
              title="Pending"
              value={stats.pending}
              color={warning}
              cardBg={cardBg}
              borderCol={borderCol}
              textColor={textColor}
              muted={muted}
            />
            <StatCard
              icon="user-check"
              title="Approved"
              value={stats.approved}
              color={success}
              cardBg={cardBg}
              borderCol={borderCol}
              textColor={textColor}
              muted={muted}
            />
            <StatCard
              icon="user-x"
              title="Rejected"
              value={stats.rejected}
              color={danger}
              cardBg={cardBg}
              borderCol={borderCol}
              textColor={textColor}
              muted={muted}
            />
          </View>

          {/* Filter Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.tabsScroll}
          >
            <View style={styles.tabsRow}>
              {tabs.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[
                      styles.tab,
                      {
                        backgroundColor: isActive ? tint : "transparent",
                        borderColor: isActive ? tint : borderCol,
                      },
                    ]}
                    onPress={() => setActiveTab(tab.key)}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        { color: isActive ? btnTextColor : muted },
                      ]}
                    >
                      {tab.label}
                    </Text>
                    {tab.count > 0 && (
                      <View
                        style={[
                          styles.tabCount,
                          {
                            backgroundColor: isActive
                              ? "rgba(255,255,255,0.25)"
                              : tintSoft,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.tabCountText,
                            { color: isActive ? btnTextColor : tintText },
                          ]}
                        >
                          {tab.count}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {/* List */}
          <View
            style={[
              styles.card,
              { backgroundColor: cardBg, borderColor: borderCol },
            ]}
          >
            <View style={styles.listHeader}>
              <View style={styles.listHeaderLeft}>
                <Feather name="users" size={16} color={tintText} />
                <Text style={[styles.listHeaderTitle, { color: textColor }]}>
                  {activeTab === "all"
                    ? "All Residents"
                    : activeTab === "pending"
                      ? "Pending Approvals"
                      : activeTab === "approved"
                        ? "Approved"
                        : "Rejected"}
                </Text>
              </View>
              <Text style={[styles.listCount, { color: muted }]}>
                {filteredResidents.length} resident
                {filteredResidents.length !== 1 ? "s" : ""}
              </Text>
            </View>

            {filteredResidents.length === 0 ? (
              <View style={styles.emptyState}>
                <Feather
                  name="users"
                  size={36}
                  color={muted}
                  style={{ opacity: 0.3 }}
                />
                <Text style={[styles.emptyText, { color: muted }]}>
                  {activeTab === "all"
                    ? "No residents found"
                    : activeTab === "pending"
                      ? "No pending approvals"
                      : activeTab === "approved"
                        ? "No approved residents"
                        : "No rejected applications"}
                </Text>
              </View>
            ) : (
              <View style={styles.residentsList}>
                {filteredResidents.map((resident) => (
                  <ResidentCard
                    key={resident.id}
                    resident={resident}
                    onAction={handleResidentAction}
                    showActions={
                      activeTab === "pending" ||
                      activeTab === "all" ||
                      activeTab === "rejected"
                    }
                    colors={colors}
                  />
                ))}
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onHide={hideToast}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  pageTitle: { fontSize: 20, fontWeight: "700", letterSpacing: -0.3 },
  pageSub: { fontSize: 12, marginTop: 1 },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 12,
  },
  loadingIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  loadingText: { fontSize: 14 },
  // Stats
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statCard: {
    flexGrow: 1,
    flexBasis: "45%",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  statIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  statValue: { fontSize: 22, fontWeight: "700", letterSpacing: -0.5 },
  statTitle: { fontSize: 12, fontWeight: "500" },
  // Tabs
  tabsScroll: { marginBottom: 4 },
  tabsRow: { flexDirection: "row", gap: 8, paddingBottom: 4 },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  tabText: { fontSize: 13, fontWeight: "600" },
  tabCount: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 20,
    alignItems: "center",
  },
  tabCountText: { fontSize: 10, fontWeight: "700" },
  // Card + list header
  card: { borderRadius: 16, borderWidth: 1, padding: 16 },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  listHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  listHeaderTitle: { fontSize: 15, fontWeight: "600" },
  listCount: { fontSize: 12 },
  // Empty state
  emptyState: { alignItems: "center", paddingVertical: 32, gap: 10 },
  emptyText: { fontSize: 13 },
  // Resident cards
  residentsList: { gap: 10 },
  residentCard: { borderRadius: 12, borderWidth: 1, padding: 14 },
  residentRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 14, fontWeight: "700" },
  residentInfo: { flex: 1, gap: 2 },
  residentName: { fontSize: 14, fontWeight: "600" },
  residentMeta: { fontSize: 12 },
  metaPillRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  metaPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  metaPillText: { fontSize: 11, fontWeight: "700" },
  statusPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusPillText: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  residentBtns: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  approveBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: "#10B981",
    paddingVertical: 9,
    borderRadius: 10,
  },
  approveBtnText: { color: "#ffffff", fontSize: 13, fontWeight: "600" },
  rejectBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: "#EF4444",
    paddingVertical: 9,
    borderRadius: 10,
  },
  rejectBtnText: { color: "#ffffff", fontSize: 13, fontWeight: "600" },
});
