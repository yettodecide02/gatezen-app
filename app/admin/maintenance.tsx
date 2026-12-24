// @ts-nocheck
import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  TextInput,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useThemeColors } from "@/hooks/useThemeColors";
import { useAppContext } from "@/contexts/AppContext";
import { queryKeys } from "@/lib/queryKeys";
import {
  fetchAdminMaintenance,
  updateAdminMaintenanceStatus,
  addAdminMaintenanceComment,
} from "@/lib/queries/admin";
import Toast from "@/components/Toast";
import { useToast } from "@/hooks/useToast";

// --- Allowed status transitions (strictly forward) ---
const ALLOWED_TRANSITIONS = {
  SUBMITTED: ["IN_PROGRESS"],
  IN_PROGRESS: ["RESOLVED"],
  RESOLVED: ["CLOSED"],
  CLOSED: [],
};

function getStatusConfig(colors) {
  return {
    SUBMITTED: {
      icon: "clock",
      color: colors.warning,
      bg: colors.warning + "1F",
      label: "Submitted",
    },
    IN_PROGRESS: {
      icon: "play-circle",
      color: colors.info,
      bg: colors.info + "1F",
      label: "In Progress",
    },
    RESOLVED: {
      icon: "check-circle",
      color: colors.success,
      bg: colors.success + "1F",
      label: "Resolved",
    },
    CLOSED: {
      icon: "x-circle",
      color: colors.muted,
      bg: colors.muted + "1F",
      label: "Close",
    },
  };
}

function getStatusPill(status, colors) {
  const s = status?.toUpperCase();
  if (s === "RESOLVED")
    return {
      bg: colors.success + "1F",
      text: colors.isDark ? colors.success : "#065F46",
    };
  if (s === "IN_PROGRESS")
    return {
      bg: colors.info + "1F",
      text: colors.isDark ? colors.info : "#1E40AF",
    };
  if (s === "SUBMITTED" || s === "PENDING")
    return {
      bg: colors.warning + "1F",
      text: colors.isDark ? colors.warning : "#92400E",
    };
  return { bg: colors.muted + "1F", text: colors.muted };
}

function getPriorityColor(priority, colors) {
  switch (priority?.toLowerCase()) {
    case "high":
      return colors.danger;
    case "medium":
      return colors.warning;
    case "low":
      return colors.success;
    default:
      return colors.muted;
  }
}

// --- Maintenance Card ---
function MaintenanceCard({
  item,
  colors,
  statusConfig,
  onStatusUpdate,
  updateLoading,
  onAddComment,
}) {
  const {
    cardBg,
    fieldBg,
    text: textColor,
    muted,
    tint,
    tintText,
    tintSoft,
    borderCol,
    borderStrong,
    warning,
    btnTextColor,
  } = colors;
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [commentLoading, setCommentLoading] = useState(false);
  const pill = getStatusPill(item.status, colors);

  const handleSubmitComment = async () => {
    if (!commentText.trim()) return;
    setCommentLoading(true);
    await onAddComment(item.id, commentText.trim());
    setCommentText("");
    setCommentLoading(false);
  };

  return (
    <View
      style={[
        styles.mCard,
        {
          backgroundColor: cardBg,
          borderColor: borderCol,
        },
      ]}
    >
      {/* Card header row */}
      <View style={styles.mCardTop}>
        <View style={[styles.mIconCircle, { backgroundColor: warning + "1A" }]}>
          <Feather name="tool" size={15} color={warning} />
        </View>
        <View style={styles.mCardInfo}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text
              style={[styles.mCardTitle, { color: textColor }]}
              numberOfLines={1}
            >
              {item.title || "Maintenance Request"}
            </Text>
            {item.priority && (
              <View
                style={[
                  styles.priorityDot,
                  { backgroundColor: getPriorityColor(item.priority, colors) },
                ]}
              />
            )}
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              marginTop: 2,
            }}
          >
            <Feather name="tag" size={11} color={muted} />
            <Text style={[styles.mMeta, { color: muted }]}>
              {item.category || "General"}
            </Text>
          </View>
        </View>
        <View style={[styles.pill, { backgroundColor: pill.bg }]}>
          <Text style={[styles.pillText, { color: pill.text }]}>
            {item.status?.replace("_", " ")}
          </Text>
        </View>
      </View>

      {/* Description */}
      {item.description && (
        <Text style={[styles.mDesc, { color: muted }]} numberOfLines={2}>
          {item.description}
        </Text>
      )}

      {/* Footer meta */}
      <View style={[styles.mCardMeta, { borderTopColor: borderCol }]}>
        <View style={styles.mMetaItem}>
          <Feather name="user" size={11} color={muted} />
          <Text style={[styles.mMeta, { color: muted }]}>
            {item.user?.name || "Unknown"}
          </Text>
        </View>
        <View style={styles.mMetaItem}>
          <Feather name="calendar" size={11} color={muted} />
          <Text style={[styles.mMeta, { color: muted }]}>
            {new Date(item.createdAt).toLocaleDateString()}
          </Text>
        </View>
      </View>

      {/* Status Action Buttons */}
      <View style={[styles.mActions, { borderTopColor: borderCol }]}>
        {Object.entries(statusConfig).map(([status, cfg]) => {
          const currentStatus = item.status?.toUpperCase();
          if (!ALLOWED_TRANSITIONS[currentStatus]?.includes(status))
            return null;
          return (
            <TouchableOpacity
              key={status}
              style={[
                styles.mActionBtn,
                { backgroundColor: cfg.bg, opacity: updateLoading ? 0.5 : 1 },
              ]}
              onPress={() => onStatusUpdate(item.id, status)}
              disabled={!!updateLoading}
            >
              <Feather name={cfg.icon} size={12} color={cfg.color} />
              <Text style={[styles.mActionBtnText, { color: cfg.color }]}>
                {updateLoading ? "..." : cfg.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Comments Toggle */}
      <TouchableOpacity
        style={[styles.commentToggle, { borderTopColor: borderCol }]}
        onPress={() => setShowComments((v) => !v)}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Feather name="message-circle" size={13} color={tintText} />
          <Text style={[styles.commentToggleText, { color: tintText }]}>
            {item.comments?.length || 0} Comment
            {(item.comments?.length || 0) !== 1 ? "s" : ""}
          </Text>
        </View>
        <Feather
          name={showComments ? "chevron-up" : "chevron-down"}
          size={13}
          color={muted}
        />
      </TouchableOpacity>

      {showComments && (
        <View style={[styles.commentsSection, { borderTopColor: borderCol }]}>
          {!item.comments || item.comments.length === 0 ? (
            <Text style={[styles.noComments, { color: muted }]}>
              No comments yet.
            </Text>
          ) : (
            item.comments.map((c) => (
              <View
                key={c.id}
                style={[styles.commentItem, { backgroundColor: fieldBg }]}
              >
                <View style={styles.commentHeader}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Text style={[styles.commentAuthor, { color: textColor }]}>
                      {c.user?.name || "Unknown"}
                    </Text>
                    {c.user?.role === "ADMIN" && (
                      <View
                        style={[
                          styles.adminBadge,
                          { backgroundColor: tintSoft },
                        ]}
                      >
                        <Text
                          style={[styles.adminBadgeText, { color: tintText }]}
                        >
                          Admin
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.commentTime, { color: muted }]}>
                    {new Date(c.createdAt).toLocaleDateString()}
                  </Text>
                </View>
                <Text style={[styles.commentText, { color: textColor }]}>
                  {c.text}
                </Text>
              </View>
            ))
          )}
          <View style={[styles.addCommentRow, { borderTopColor: borderCol }]}>
            <TextInput
              style={[
                styles.commentInput,
                {
                  backgroundColor: fieldBg,
                  color: textColor,
                  borderColor: borderStrong,
                },
              ]}
              placeholder="Add a comment..."
              placeholderTextColor={muted}
              value={commentText}
              onChangeText={setCommentText}
              multiline
            />
            <TouchableOpacity
              style={[
                styles.sendBtn,
                {
                  backgroundColor: tint,
                  opacity: commentLoading || !commentText.trim() ? 0.4 : 1,
                },
              ]}
              onPress={handleSubmitComment}
              disabled={commentLoading || !commentText.trim()}
            >
              <Feather name="send" size={14} color={btnTextColor} />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

// --- Stat Card ---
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
      <View style={[styles.statIconWrap, { backgroundColor: color + "1A" }]}>
        <Feather name={icon} size={16} color={color} />
      </View>
      <Text style={[styles.statValue, { color: textColor }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: muted }]}>{title}</Text>
    </View>
  );
}

// --- Main Component ---
export default function AdminMaintenance() {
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
    info,
  } = colors;
  const statusConfig = getStatusConfig(colors);
  const insets = useSafeAreaInsets();

  const { token, communityId, enabledFeatures } = useAppContext();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("all");
  const [updateLoading, setUpdateLoading] = useState({});

  const { toast, showError, showSuccess, hideToast } = useToast();

  React.useEffect(() => {
    if (enabledFeatures.length > 0 && !enabledFeatures.includes("HELPDESK")) {
      router.replace("/admin");
    }
  }, [enabledFeatures]);

  const {
    data: maintenance = [],
    isLoading: loading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.maintenance(communityId ?? ""),
    queryFn: () => fetchAdminMaintenance(token, communityId),
    enabled: !!communityId,
    staleTime: 5 * 60 * 1000,
  });

  const refreshing = isFetching && !loading;

  const statusMutation = useMutation({
    mutationFn: ({ ticketId, status }) =>
      updateAdminMaintenanceStatus(token, ticketId, status),
    onMutate: ({ ticketId }) =>
      setUpdateLoading((p) => ({ ...p, [ticketId]: true })),
    onSuccess: (_, { ticketId, status }) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.maintenance(communityId ?? ""),
      });
      showSuccess(
        `Status updated to ${statusConfig[status]?.label || status}`,
      );
    },
    onError: (e) =>
      showError(e?.response?.data?.error || "Failed to update status"),
    onSettled: (_, __, { ticketId }) =>
      setUpdateLoading((p) => ({ ...p, [ticketId]: false })),
  });

  const commentMutation = useMutation({
    mutationFn: ({ ticketId, text }) =>
      addAdminMaintenanceComment(token, ticketId, { text }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.maintenance(communityId ?? ""),
      }),
    onError: (e) =>
      showError(e?.response?.data?.error || "Failed to add comment"),
  });

  const handleStatusUpdate = (ticketId, newStatus) => {
    statusMutation.mutate({ ticketId, status: newStatus });
  };

  const handleAddComment = async (ticketId, text) => {
    await commentMutation.mutateAsync({ ticketId, text });
  };

  const getFiltered = () => {
    switch (activeTab) {
      case "pending":
        return maintenance.filter(
          (m) => m.status === "PENDING" || m.status === "SUBMITTED",
        );
      case "in_progress":
        return maintenance.filter((m) => m.status === "IN_PROGRESS");
      case "resolved":
        return maintenance.filter((m) => m.status === "RESOLVED");
      case "closed":
        return maintenance.filter((m) => m.status === "CLOSED");
      default:
        return maintenance;
    }
  };

  const pending = maintenance.filter(
    (m) => m.status === "PENDING" || m.status === "SUBMITTED",
  ).length;
  const inProgress = maintenance.filter(
    (m) => m.status === "IN_PROGRESS",
  ).length;
  const resolved = maintenance.filter((m) => m.status === "RESOLVED").length;
  const closed = maintenance.filter((m) => m.status === "CLOSED").length;
  const stats = {
    total: maintenance.length,
    pending,
    inProgress,
    resolved,
    closed,
  };

  const tabs = [
    { key: "all", label: "All", count: stats.total },
    { key: "pending", label: "Pending", count: stats.pending },
    { key: "in_progress", label: "In Progress", count: stats.inProgress },
    { key: "resolved", label: "Resolved", count: stats.resolved },
    { key: "closed", label: "Closed", count: stats.closed },
  ];

  const filteredMaintenance = getFiltered();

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
        <Feather
          name="tool"
          size={32}
          color={tintText}
          style={{ opacity: 0.5, marginBottom: 12 }}
        />
        <Text style={{ fontSize: 14, color: muted }}>
          Loading maintenance requests...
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
            <Text style={[styles.headerTitle, { color: textColor }]}>
              Maintenance
            </Text>
            <Text style={[styles.headerSub, { color: muted }]}>
              Manage maintenance requests
            </Text>
          </View>
        </View>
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
              icon="tool"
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
              icon="play-circle"
              title="In Progress"
              value={stats.inProgress}
              color={info}
              cardBg={cardBg}
              borderCol={borderCol}
              textColor={textColor}
              muted={muted}
            />
            <StatCard
              icon="check-circle"
              title="Resolved"
              value={stats.resolved}
              color={success}
              cardBg={cardBg}
              borderCol={borderCol}
              textColor={textColor}
              muted={muted}
            />
          </View>

          {/* Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginBottom: 4 }}
          >
            <View style={{ flexDirection: "row", gap: 8, paddingBottom: 4 }}>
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

          {/* List container */}
          <View
            style={[
              styles.card,
              { backgroundColor: cardBg, borderColor: borderCol },
            ]}
          >
            <View style={styles.listHeader}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Feather name="tool" size={16} color={tintText} />
                <Text style={[styles.listHeaderTitle, { color: textColor }]}>
                  {activeTab === "all"
                    ? "All Requests"
                    : activeTab === "pending"
                      ? "Pending"
                      : activeTab === "in_progress"
                        ? "In Progress"
                        : activeTab === "resolved"
                          ? "Resolved"
                          : "Closed"}
                </Text>
              </View>
              <Text style={[styles.listCount, { color: muted }]}>
                {filteredMaintenance.length}
              </Text>
            </View>

            {filteredMaintenance.length === 0 ? (
              <View style={styles.emptyState}>
                <Feather
                  name="tool"
                  size={36}
                  color={muted}
                  style={{ opacity: 0.3 }}
                />
                <Text style={[styles.emptyText, { color: muted }]}>
                  No maintenance requests found
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {filteredMaintenance.map((item) => (
                  <MaintenanceCard
                    key={item.id}
                    item={item}
                    colors={colors}
                    statusConfig={statusConfig}
                    onStatusUpdate={handleStatusUpdate}
                    updateLoading={updateLoading[item.id]}
                    onAddComment={handleAddComment}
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
  headerTitle: { fontSize: 20, fontWeight: "700", letterSpacing: -0.3 },
  headerSub: { fontSize: 12, marginTop: 1 },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 12,
  },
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
  statLabel: { fontSize: 12, fontWeight: "500" },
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
    alignItems: "center",
  },
  tabCountText: { fontSize: 10, fontWeight: "700" },
  card: { borderRadius: 16, borderWidth: 1, padding: 16 },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  listHeaderTitle: { fontSize: 15, fontWeight: "600" },
  listCount: { fontSize: 12, fontWeight: "600" },
  emptyState: { alignItems: "center", paddingVertical: 32, gap: 10 },
  emptyText: { fontSize: 13 },
  // Maintenance cards
  mCard: { borderRadius: 14, borderWidth: 1, padding: 14 },
  mCardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 10,
  },
  mIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  mCardInfo: { flex: 1 },
  mCardTitle: { fontSize: 14, fontWeight: "600", flex: 1 },
  priorityDot: { width: 8, height: 8, borderRadius: 4 },
  mMeta: { fontSize: 12 },
  mDesc: { fontSize: 13, lineHeight: 19, marginBottom: 10 },
  mCardMeta: {
    flexDirection: "row",
    gap: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    marginBottom: 10,
  },
  mMetaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  mActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  mActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  mActionBtnText: { fontSize: 12, fontWeight: "600" },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  pillText: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  commentToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    marginTop: 8,
  },
  commentToggleText: { fontSize: 12, fontWeight: "600" },
  commentsSection: { paddingTop: 10, borderTopWidth: 1, marginTop: 8, gap: 8 },
  noComments: { fontSize: 12, textAlign: "center", paddingVertical: 8 },
  commentItem: { borderRadius: 10, padding: 10, gap: 4 },
  commentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  commentAuthor: { fontSize: 12, fontWeight: "600" },
  adminBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  adminBadgeText: { fontSize: 9, fontWeight: "700" },
  commentTime: { fontSize: 10 },
  commentText: { fontSize: 12, lineHeight: 18 },
  addCommentRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  commentInput: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    maxHeight: 80,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
});
