// @ts-nocheck
import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import ConfirmModal from "@/components/ConfirmModal";
import LoadingButton from "@/components/LoadingButton";
import Toast from "@/components/Toast";
import { useAppContext } from "@/contexts/AppContext";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useThemeColor } from "@/hooks/useThemeColor";
import { useToast } from "@/hooks/useToast";
import { queryKeys } from "@/lib/queryKeys";
import {
  dissolveAdminResidencyGroup,
  fetchAdminUnitResidencyInfo,
  updateAdminResidencyGroupPrimaryContact,
  removeAdminResidentFromUnit,
} from "@/lib/queries/admin";

export default function UnitResidency() {
  const theme = useColorScheme() ?? "light";
  const isDark = theme === "dark";
  const bg = useThemeColor({}, "background");
  const textColor = useThemeColor({}, "text");
  const tint = useThemeColor({}, "tint");
  const muted = isDark ? "#94A3B8" : "#64748B";
  const borderCol = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
  const cardBg = isDark ? "#1A1A1A" : "#FFFFFF";
  const insets = useSafeAreaInsets();
  const { unitId, unitNumber, blockName } = useLocalSearchParams();
  const { token, user } = useAppContext();
  const queryClient = useQueryClient();
  const { toast, showError, showSuccess, hideToast } = useToast();
  const [confirmDissolve, setConfirmDissolve] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [selectedRemoveResident, setSelectedRemoveResident] = useState(null);
  const [showGroupInfo, setShowGroupInfo] = useState(false);

  const residencyKey = queryKeys.admin.unitResidency(String(unitId || ""));

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: residencyKey,
    queryFn: () => fetchAdminUnitResidencyInfo(token, String(unitId)),
    enabled: !!unitId,
    staleTime: 60 * 1000,
  });

  const unit = data?.unit;
  const residents = data?.residents ?? [];
  const ownershipGroup = data?.ownershipGroup ?? null;
  const slots = data?.slots ?? { used: 0, total: 0, remaining: 0 };

  const activePrimary = useMemo(() => {
    const residentList = data?.residents ?? [];
    return residentList.find((resident) => resident.isPrimaryContact) || null;
  }, [data?.residents]);

  const primaryMutation = useMutation({
    mutationFn: (newPrimaryId) =>
      updateAdminResidencyGroupPrimaryContact(
        token,
        ownershipGroup.id,
        newPrimaryId,
      ),
    onSuccess: () => {
      showSuccess("Primary contact updated.");
      queryClient.invalidateQueries({ queryKey: residencyKey });
      if (user?.communityId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.blocksAndUnits(user.communityId),
        });
      }
    },
    onError: (error) => {
      showError(
        error?.response?.data?.error || "Failed to update primary contact.",
      );
    },
  });

  const dissolveMutation = useMutation({
    mutationFn: () => dissolveAdminResidencyGroup(token, ownershipGroup.id),
    onSuccess: () => {
      showSuccess("Residency group dissolved.");
      setConfirmDissolve(false);
      queryClient.invalidateQueries({ queryKey: residencyKey });
      if (user?.communityId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.blocksAndUnits(user.communityId),
        });
      }
    },
    onError: (error) => {
      showError(error?.response?.data?.error || "Failed to dissolve group.");
    },
  });

  const removeMutation = useMutation({
    mutationFn: (userId) =>
      removeAdminResidentFromUnit(token, String(unitId), userId),
    onSuccess: () => {
      showSuccess("Resident removed from unit.");
      setConfirmRemove(false);
      setSelectedRemoveResident(null);
      queryClient.invalidateQueries({ queryKey: residencyKey });
      if (user?.communityId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.blocksAndUnits(user.communityId),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.residents(user.communityId),
        });
      }
    },
    onError: (error) => {
      showError(error?.response?.data?.error || "Failed to remove resident.");
    },
  });

  const isRefreshing = isFetching && !isLoading;

  if (!unitId) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: bg,
            justifyContent: "center",
            alignItems: "center",
          },
        ]}
      >
        <Text style={[styles.emptyText, { color: muted }]}>
          Missing unit ID.
        </Text>
        <LoadingButton
          label="Go back"
          bgColor={tint}
          icon="arrow-left"
          onPress={() => router.back()}
          style={{ marginTop: 12 }}
        />
      </View>
    );
  }

  if (isLoading) {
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
        <ActivityIndicator size="large" color={tint} />
        <Text style={[styles.emptyText, { color: muted, marginTop: 12 }]}>
          Loading unit residency...
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      <ConfirmModal
        visible={confirmDissolve}
        title="Dissolve ownership group"
        message="This will unlink the group from the unit and clear primary contact status."
        confirmLabel="Dissolve"
        confirmColor="#EF4444"
        icon="trash-2"
        loading={dissolveMutation.isPending}
        onConfirm={() => dissolveMutation.mutate()}
        onCancel={() => setConfirmDissolve(false)}
      />

      <ConfirmModal
        visible={confirmRemove}
        title="Remove resident"
        message={
          selectedRemoveResident
            ? `Remove ${selectedRemoveResident.name} from this unit? This will clear their unit assignment.`
            : "Remove resident from unit?"
        }
        confirmLabel="Remove"
        confirmColor="#EF4444"
        icon="user-x"
        loading={removeMutation.isPending}
        onConfirm={() => {
          if (selectedRemoveResident?.id) {
            removeMutation.mutate(selectedRemoveResident.id);
          }
        }}
        onCancel={() => {
          setConfirmRemove(false);
          setSelectedRemoveResident(null);
        }}
      />

      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 18),
            borderBottomColor: borderCol,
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
            <Text style={[styles.title, { color: textColor }]}>
              Unit residency
            </Text>
            <Text style={[styles.subtitle, { color: muted }]}>
              {blockName ? `${blockName} · ` : ""}
              {unitNumber || unit?.number || "Unit"}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={() =>
            router.push({
              pathname: "/admin/add-member",
              params: {
                unitId: String(unitId),
                unitNumber: unit?.number || unitNumber || "",
              },
            })
          }
          style={[styles.addBtn, { backgroundColor: tint }]}
        >
          <Feather name="user-plus" size={16} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refetch}
            tintColor={tint}
          />
        }
      >
        <View
          style={[
            styles.card,
            { backgroundColor: cardBg, borderColor: borderCol },
          ]}
        >
          <View style={styles.cardTopRow}>
            <View>
              <Text style={[styles.unitNumber, { color: textColor }]}>
                {unit?.number || unitNumber || "Unit"}
              </Text>
              <Text style={[styles.helper, { color: muted }]}>
                {blockName ? `in ${blockName}` : "Unit overview"}
              </Text>
            </View>
            <View style={[styles.slotPill, { backgroundColor: `${tint}15` }]}>
              <Text style={[styles.slotPillText, { color: tint }]}>
                {slots.used}/{slots.total}
              </Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View
              style={[
                styles.statCard,
                { backgroundColor: `${tint}10`, borderColor: `${tint}20` },
              ]}
            >
              <Text style={[styles.statValue, { color: textColor }]}>
                {slots.used}
              </Text>
              <Text style={[styles.statLabel, { color: muted }]}>Occupied</Text>
            </View>
            <View
              style={[
                styles.statCard,
                {
                  backgroundColor: isDark ? "#111111" : "#F8FAFC",
                  borderColor,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: textColor }]}>
                {slots.remaining}
              </Text>
              <Text style={[styles.statLabel, { color: muted }]}>
                Remaining
              </Text>
            </View>
          </View>
        </View>

        {ownershipGroup ? (
          <View
            style={[
              styles.card,
              { backgroundColor: cardBg, borderColor: borderCol },
            ]}
          >
            <View style={styles.sectionRow}>
              <Text style={[styles.sectionTitle, { color: textColor }]}>
                Ownership group
              </Text>
              <TouchableOpacity onPress={() => setShowGroupInfo((v) => !v)}>
                <Text style={[styles.linkText, { color: tint }]}>
                  {showGroupInfo ? "Hide" : "View"}
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={[styles.helper, { color: muted }]}>
              {ownershipGroup.name || "Unnamed ownership group"}
            </Text>
            {showGroupInfo && (
              <View style={styles.groupInfo}>
                <Text style={[styles.groupMeta, { color: textColor }]}>
                  Primary contact: {activePrimary?.name || "Not set"}
                </Text>
                <Text style={[styles.groupMeta, { color: muted }]}>
                  Group type: {ownershipGroup.groupType}
                </Text>
                <LoadingButton
                  label="Dissolve group"
                  loadingLabel="Dissolving..."
                  loading={dissolveMutation.isPending}
                  bgColor="#EF4444"
                  icon="trash-2"
                  onPress={() => setConfirmDissolve(true)}
                  style={{ marginTop: 10 }}
                />
              </View>
            )}
          </View>
        ) : (
          <View
            style={[
              styles.card,
              { backgroundColor: cardBg, borderColor: borderCol },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: textColor }]}>
              No ownership group yet
            </Text>
            <Text style={[styles.helper, { color: muted }]}>
              Create an owner from the add-member flow to initialize the group.
            </Text>
          </View>
        )}

        <View
          style={[
            styles.card,
            { backgroundColor: cardBg, borderColor: borderCol },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: textColor }]}>
            Residents
          </Text>
          {residents.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name="users" size={28} color={muted} />
              <Text style={[styles.helper, { color: muted }]}>
                No residents in this unit yet.
              </Text>
            </View>
          ) : (
            residents.map((resident) => {
              const isPrimary = resident.isPrimaryContact;
              const canPromote = ownershipGroup && !isPrimary;
              return (
                <View
                  key={resident.id}
                  style={[
                    styles.residentCard,
                    {
                      borderColor: borderCol,
                      backgroundColor: isPrimary
                        ? `${tint}10`
                        : isDark
                          ? "#111111"
                          : "#F8FAFC",
                    },
                  ]}
                >
                  <View style={styles.residentTop}>
                    <View style={styles.residentMain}>
                      <Text style={[styles.residentName, { color: textColor }]}>
                        {resident.name}
                      </Text>
                      <Text style={[styles.helper, { color: muted }]}>
                        {resident.email}
                      </Text>
                    </View>
                    {isPrimary && (
                      <View
                        style={[
                          styles.badge,
                          { backgroundColor: "rgba(16,185,129,0.14)" },
                        ]}
                      >
                        <Text style={[styles.badgeText, { color: "#10B981" }]}>
                          Primary
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.metaRow}>
                    <View style={styles.metaPill}>
                      <Text style={[styles.metaText, { color: muted }]}>
                        {resident.residentSubtype || "Resident"}
                      </Text>
                    </View>
                    {resident.isMinor && (
                      <View style={styles.metaPill}>
                        <Text style={[styles.metaText, { color: muted }]}>
                          Minor
                        </Text>
                      </View>
                    )}
                    {resident.leaseStartDate && (
                      <View style={styles.metaPill}>
                        <Text style={[styles.metaText, { color: muted }]}>
                          {resident.leaseStartDate} → {resident.leaseEndDate}
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.inlineActionsRow}>
                    {canPromote && (
                      <TouchableOpacity
                        onPress={() => primaryMutation.mutate(resident.id)}
                        style={[
                          styles.inlineAction,
                          { borderColor: borderCol },
                        ]}
                      >
                        {primaryMutation.isPending ? (
                          <ActivityIndicator size="small" color={tint} />
                        ) : (
                          <>
                            <Feather name="star" size={14} color={tint} />
                            <Text
                              style={[styles.inlineActionText, { color: tint }]}
                            >
                              Make primary contact
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      onPress={() => {
                        setSelectedRemoveResident(resident);
                        setConfirmRemove(true);
                      }}
                      style={[
                        styles.inlineActionDanger,
                        { borderColor: borderCol },
                      ]}
                    >
                      {removeMutation.isPending &&
                      selectedRemoveResident?.id === resident.id ? (
                        <ActivityIndicator size="small" color="#EF4444" />
                      ) : (
                        <>
                          <Feather name="user-x" size={14} color="#EF4444" />
                          <Text
                            style={[
                              styles.inlineActionText,
                              { color: "#EF4444" },
                            ]}
                          >
                            Remove
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 20, fontWeight: "700" },
  subtitle: { fontSize: 12, marginTop: 1 },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  unitNumber: { fontSize: 18, fontWeight: "700" },
  helper: { fontSize: 12.5, lineHeight: 18 },
  slotPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  slotPillText: { fontSize: 12, fontWeight: "700" },
  statsRow: { flexDirection: "row", gap: 10 },
  statCard: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 12 },
  statValue: { fontSize: 20, fontWeight: "700" },
  statLabel: { fontSize: 12, marginTop: 4 },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  linkText: { fontSize: 12, fontWeight: "700" },
  groupInfo: { marginTop: 8, gap: 8 },
  groupMeta: { fontSize: 13 },
  emptyState: { alignItems: "center", gap: 8, paddingVertical: 18 },
  residentCard: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 },
  residentTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  residentMain: { flex: 1, gap: 2 },
  residentName: { fontSize: 15, fontWeight: "700" },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: "700" },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metaPill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(148,163,184,0.12)",
  },
  metaText: { fontSize: 11, fontWeight: "600" },
  inlineAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
  },
  inlineActionText: { fontSize: 12, fontWeight: "700" },
  inlineActionDanger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
  },
  inlineActionsRow: { flexDirection: "row", gap: 8 },
  emptyText: { fontSize: 14 },
});
