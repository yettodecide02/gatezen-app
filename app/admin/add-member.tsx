// @ts-nocheck
import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import FormField from "@/components/FormField";
import LoadingButton from "@/components/LoadingButton";
import Toast from "@/components/Toast";
import { useAppContext } from "@/contexts/AppContext";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useThemeColor } from "@/hooks/useThemeColor";
import { useToast } from "@/hooks/useToast";
import { queryKeys } from "@/lib/queryKeys";
import {
  createAdminMember,
  fetchAdminBlocksAndUnits,
  fetchAdminUnitResidencyInfo,
} from "@/lib/queries/admin";

const ROLES = ["RESIDENT", "ADMIN", "GATEKEEPER", "STAFF"];
const RESIDENT_SUBTYPES = ["OWNER", "TENANT"];

export default function AddMember() {
  const theme = useColorScheme() ?? "light";
  const isDark = theme === "dark";
  const bg = useThemeColor({}, "background");
  const textColor = useThemeColor({}, "text");
  const tint = useThemeColor({}, "tint");
  const muted = isDark ? "#94A3B8" : "#64748B";
  const borderCol = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
  const cardBg = isDark ? "#1A1A1A" : "#FFFFFF";
  const fieldBg = isDark ? "#111111" : "#F8FAFC";
  const insets = useSafeAreaInsets();

  const { unitId: initialUnitId, unitNumber: initialUnitNumber } =
    useLocalSearchParams();
  const { user, token } = useAppContext();
  const queryClient = useQueryClient();
  const { toast, showError, showSuccess, hideToast } = useToast();

  const [role, setRole] = useState("RESIDENT");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [unitId, setUnitId] = useState("");
  const [residentSubtype, setResidentSubtype] = useState("OWNER");
  const [isMinor, setIsMinor] = useState(false);
  const [guardianId, setGuardianId] = useState("");
  const [leaseStartDate, setLeaseStartDate] = useState("");
  const [leaseEndDate, setLeaseEndDate] = useState("");
  const [groupName, setGroupName] = useState("");
  const [showUnitPicker, setShowUnitPicker] = useState(false);
  const [showGuardianPicker, setShowGuardianPicker] = useState(false);
  const [errors, setErrors] = useState({});

  const blocksKey = queryKeys.admin.blocksAndUnits(user?.communityId ?? "");
  const residencyKey = queryKeys.admin.unitResidency(unitId || "pending");

  const { data: blocksData = [], isFetching: blocksLoading } = useQuery({
    queryKey: blocksKey,
    queryFn: () => fetchAdminBlocksAndUnits(token, user!.communityId as string),
    enabled: !!user?.communityId,
    staleTime: 30 * 60 * 1000,
    select: (data) => data?.blocks ?? data?.data ?? data ?? [],
  });

  const { data: selectedUnitInfo } = useQuery({
    queryKey: residencyKey,
    queryFn: () => fetchAdminUnitResidencyInfo(token, unitId),
    enabled: role === "RESIDENT" && !!unitId,
    staleTime: 2 * 60 * 1000,
  });

  useEffect(() => {
    if (initialUnitId && !unitId) {
      setUnitId(String(initialUnitId));
    }
    if (initialUnitNumber && !groupName) {
      setGroupName(String(initialUnitNumber));
    }
  }, [initialUnitId, initialUnitNumber, unitId, groupName]);

  const allUnits = useMemo(() => {
    return (blocksData || []).flatMap((block) =>
      (block.units || []).map((unit) => ({
        ...unit,
        blockName: block.name,
        blockId: block.id,
      })),
    );
  }, [blocksData]);

  const selectedUnit = useMemo(
    () => allUnits.find((unit) => unit.id === unitId) || null,
    [allUnits, unitId],
  );

  const guardians = useMemo(() => {
    const source = selectedUnitInfo?.residents || selectedUnit?.residents || [];
    return source.filter(
      (resident) => !resident.isMinor && resident.residentStatus !== "INACTIVE",
    );
  }, [selectedUnitInfo, selectedUnit]);

  useEffect(() => {
    if (!selectedUnitInfo?.residents?.length && guardianId) {
      setGuardianId("");
    }
  }, [guardianId, selectedUnitInfo]);

  const submitMutation = useMutation({
    mutationFn: (payload) => createAdminMember(token, payload),
    onSuccess: (response) => {
      showSuccess(response?.message || "Member created successfully.");
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
      if (user?.communityId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.residents(user.communityId),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.blocksAndUnits(user.communityId),
        });
        if (unitId) {
          queryClient.invalidateQueries({
            queryKey: queryKeys.admin.unitResidency(unitId),
          });
        }
      }
      router.back();
    },
    onError: (error) => {
      const msg =
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        "Failed to create member.";
      showError(msg);
    },
  });

  const validate = () => {
    const nextErrors = {};
    if (!name.trim()) nextErrors.name = "Name is required";
    if (!email.trim()) nextErrors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid email";
    }
    if (!password.trim() || password.trim().length < 6) {
      nextErrors.password = "Password must be at least 6 characters";
    }
    if (role === "RESIDENT") {
      if (!unitId) nextErrors.unitId = "Pick a unit";
      if (!residentSubtype) nextErrors.residentSubtype = "Pick a subtype";
      if (residentSubtype === "TENANT") {
        if (!leaseStartDate.trim())
          nextErrors.leaseStartDate = "Start date required";
        if (!leaseEndDate.trim()) nextErrors.leaseEndDate = "End date required";
      }
      if (isMinor && !guardianId) nextErrors.guardianId = "Choose a guardian";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;

    const payload = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: password.trim(),
      phone: phone.trim() || undefined,
      role,
      unitId: role === "RESIDENT" ? unitId : undefined,
      residentSubtype: role === "RESIDENT" ? residentSubtype : undefined,
      groupName:
        role === "RESIDENT" && residentSubtype === "OWNER"
          ? groupName.trim() || undefined
          : undefined,
      isMinor: role === "RESIDENT" ? isMinor : false,
      guardianId: role === "RESIDENT" && isMinor ? guardianId : undefined,
      leaseStartDate:
        role === "RESIDENT" && residentSubtype === "TENANT"
          ? leaseStartDate.trim()
          : undefined,
      leaseEndDate:
        role === "RESIDENT" && residentSubtype === "TENANT"
          ? leaseEndDate.trim()
          : undefined,
    };

    submitMutation.mutate(payload);
  };

  const selectedGuardian = guardians.find(
    (resident) => resident.id === guardianId,
  );

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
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
            <Text style={[styles.title, { color: textColor }]}>Add Member</Text>
            <Text style={[styles.subtitle, { color: muted }]}>
              Create a resident or staff account
            </Text>
          </View>
        </View>
        <View style={[styles.roleBadge, { backgroundColor: `${tint}15` }]}>
          <Text style={[styles.roleBadgeText, { color: tint }]}>{role}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.card,
            { backgroundColor: cardBg, borderColor: borderCol },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: textColor }]}>
            Member type
          </Text>
          <View style={styles.chipRow}>
            {ROLES.map((item) => {
              const active = role === item;
              return (
                <TouchableOpacity
                  key={item}
                  onPress={() => setRole(item)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? tint : fieldBg,
                      borderColor: active ? tint : borderCol,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? "#fff" : textColor },
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: cardBg, borderColor: borderCol },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: textColor }]}>
            Basic details
          </Text>
          <FormField
            label="Full name"
            icon="user"
            required
            placeholder="e.g. Arjun Kumar"
            value={name}
            onChangeText={(value) => setName(value)}
            error={errors.name}
            fieldBg={fieldBg}
            borderCol={borderCol}
            textColor={textColor}
            iconColor={muted}
            tint={tint}
          />
          <FormField
            label="Email"
            icon="mail"
            required
            placeholder="name@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={(value) => setEmail(value)}
            error={errors.email}
            fieldBg={fieldBg}
            borderCol={borderCol}
            textColor={textColor}
            iconColor={muted}
            tint={tint}
          />
          <FormField
            label="Phone"
            icon="phone"
            placeholder="Optional"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={(value) => setPhone(value)}
            fieldBg={fieldBg}
            borderCol={borderCol}
            textColor={textColor}
            iconColor={muted}
            tint={tint}
          />
          <FormField
            label="Password"
            icon="lock"
            required
            placeholder="At least 6 characters"
            secureTextEntry
            value={password}
            onChangeText={(value) => setPassword(value)}
            error={errors.password}
            fieldBg={fieldBg}
            borderCol={borderCol}
            textColor={textColor}
            iconColor={muted}
            tint={tint}
          />
        </View>

        {role === "RESIDENT" && (
          <View
            style={[
              styles.card,
              { backgroundColor: cardBg, borderColor: borderCol },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: textColor }]}>
              Resident details
            </Text>
            <Text style={[styles.helper, { color: muted }]}>
              Choose a unit, then complete the resident-specific details.
            </Text>

            <TouchableOpacity
              onPress={() => setShowUnitPicker(true)}
              style={[
                styles.selector,
                {
                  backgroundColor: fieldBg,
                  borderColor: errors.unitId ? "#EF4444" : borderCol,
                },
              ]}
            >
              <View style={styles.selectorLeft}>
                <Feather name="home" size={16} color={muted} />
                <View>
                  <Text style={[styles.selectorLabel, { color: textColor }]}>
                    Unit
                  </Text>
                  <Text
                    style={[
                      styles.selectorValue,
                      { color: unitId ? textColor : muted },
                    ]}
                  >
                    {selectedUnit
                      ? `${selectedUnit.blockName} · ${selectedUnit.number}`
                      : initialUnitNumber || "Pick a unit"}
                  </Text>
                </View>
              </View>
              <Feather name="chevron-right" size={16} color={muted} />
            </TouchableOpacity>
            {!!errors.unitId && (
              <Text style={styles.inlineError}>{errors.unitId}</Text>
            )}

            <View style={styles.chipRow}>
              {RESIDENT_SUBTYPES.map((item) => {
                const active = residentSubtype === item;
                return (
                  <TouchableOpacity
                    key={item}
                    onPress={() => setResidentSubtype(item)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? tint : fieldBg,
                        borderColor: active ? tint : borderCol,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? "#fff" : textColor },
                      ]}
                    >
                      {item}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {!!errors.residentSubtype && (
              <Text style={styles.inlineError}>{errors.residentSubtype}</Text>
            )}

            {residentSubtype === "OWNER" && (
              <FormField
                label="Group name"
                icon="users"
                placeholder="Optional for ownership groups"
                value={groupName}
                onChangeText={(value) => setGroupName(value)}
                fieldBg={fieldBg}
                borderCol={borderCol}
                textColor={textColor}
                iconColor={muted}
                tint={tint}
              />
            )}

            {residentSubtype === "TENANT" && (
              <View style={styles.dualRow}>
                <View style={styles.flexField}>
                  <FormField
                    label="Lease start"
                    icon="calendar"
                    required
                    placeholder="YYYY-MM-DD"
                    value={leaseStartDate}
                    onChangeText={(value) => setLeaseStartDate(value)}
                    error={errors.leaseStartDate}
                    fieldBg={fieldBg}
                    borderCol={borderCol}
                    textColor={textColor}
                    iconColor={muted}
                    tint={tint}
                  />
                </View>
                <View style={styles.flexField}>
                  <FormField
                    label="Lease end"
                    icon="calendar"
                    required
                    placeholder="YYYY-MM-DD"
                    value={leaseEndDate}
                    onChangeText={(value) => setLeaseEndDate(value)}
                    error={errors.leaseEndDate}
                    fieldBg={fieldBg}
                    borderCol={borderCol}
                    textColor={textColor}
                    iconColor={muted}
                    tint={tint}
                  />
                </View>
              </View>
            )}

            <View style={styles.toggleRow}>
              <TouchableOpacity
                onPress={() => {
                  setIsMinor((value) => !value);
                  if (isMinor) setGuardianId("");
                }}
                style={[
                  styles.toggle,
                  {
                    borderColor: borderCol,
                    backgroundColor: isMinor ? `${tint}15` : fieldBg,
                  },
                ]}
              >
                <Feather
                  name={isMinor ? "check-square" : "square"}
                  size={16}
                  color={isMinor ? tint : muted}
                />
                <Text style={[styles.toggleText, { color: textColor }]}>
                  Minor resident
                </Text>
              </TouchableOpacity>
            </View>

            {isMinor && (
              <>
                <TouchableOpacity
                  onPress={() => setShowGuardianPicker(true)}
                  style={[
                    styles.selector,
                    {
                      backgroundColor: fieldBg,
                      borderColor: errors.guardianId ? "#EF4444" : borderCol,
                    },
                  ]}
                >
                  <View style={styles.selectorLeft}>
                    <Feather name="user-check" size={16} color={muted} />
                    <View>
                      <Text
                        style={[styles.selectorLabel, { color: textColor }]}
                      >
                        Guardian
                      </Text>
                      <Text
                        style={[
                          styles.selectorValue,
                          { color: guardianId ? textColor : muted },
                        ]}
                      >
                        {selectedGuardian
                          ? selectedGuardian.name
                          : "Choose a guardian"}
                      </Text>
                    </View>
                  </View>
                  <Feather name="chevron-right" size={16} color={muted} />
                </TouchableOpacity>
                {!!errors.guardianId && (
                  <Text style={styles.inlineError}>{errors.guardianId}</Text>
                )}
              </>
            )}

            {selectedUnitInfo?.slots && (
              <View
                style={[
                  styles.infoBox,
                  { backgroundColor: `${tint}10`, borderColor: `${tint}25` },
                ]}
              >
                <Text style={[styles.infoTitle, { color: textColor }]}>
                  Unit occupancy
                </Text>
                <Text style={[styles.infoText, { color: muted }]}>
                  {" "}
                  {selectedUnitInfo.slots.used}/{selectedUnitInfo.slots.total}{" "}
                  occupied · {selectedUnitInfo.slots.remaining} remaining
                </Text>
                {selectedUnitInfo.ownershipGroup && (
                  <Text style={[styles.infoText, { color: muted }]}>
                    Ownership group:{" "}
                    {selectedUnitInfo.ownershipGroup.name || "Unnamed"}
                  </Text>
                )}
              </View>
            )}
          </View>
        )}

        {role !== "RESIDENT" && (
          <View
            style={[
              styles.card,
              { backgroundColor: cardBg, borderColor: borderCol },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: textColor }]}>
              Access note
            </Text>
            <Text style={[styles.helper, { color: muted }]}>
              Non-resident accounts don’t need a unit. They’ll be created as
              approved immediately.
            </Text>
          </View>
        )}

        <LoadingButton
          label="Create member"
          loadingLabel="Creating..."
          loading={submitMutation.isPending}
          icon="user-plus"
          bgColor={tint}
          onPress={handleSubmit}
          style={{ marginBottom: 24 }}
        />
      </ScrollView>

      <Modal
        visible={showUnitPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowUnitPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: cardBg, borderColor: borderCol },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: textColor }]}>
                Select unit
              </Text>
              <TouchableOpacity
                onPress={() => setShowUnitPicker(false)}
                style={[styles.iconBtn, { borderColor: borderCol }]}
              >
                <Feather name="x" size={16} color={textColor} />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={{ maxHeight: 420 }}
              showsVerticalScrollIndicator={false}
            >
              {(blocksData || []).map((block) => (
                <View key={block.id} style={styles.blockGroup}>
                  <Text style={[styles.blockName, { color: textColor }]}>
                    {block.name}
                  </Text>
                  <View style={styles.unitGrid}>
                    {(block.units || []).map((unit) => {
                      const active = unit.id === unitId;
                      const occupied = (unit.residents || []).length > 0;
                      return (
                        <TouchableOpacity
                          key={unit.id}
                          onPress={() => {
                            setUnitId(unit.id);
                            setShowUnitPicker(false);
                            if (errors.unitId)
                              setErrors((prev) => ({
                                ...prev,
                                unitId: undefined,
                              }));
                          }}
                          style={[
                            styles.unitRow,
                            {
                              backgroundColor: active ? `${tint}15` : fieldBg,
                              borderColor: active ? tint : borderCol,
                            },
                          ]}
                        >
                          <View>
                            <Text
                              style={[styles.unitNumber, { color: textColor }]}
                            >
                              {unit.number}
                            </Text>
                            <Text style={[styles.unitMeta, { color: muted }]}>
                              {occupied
                                ? `${unit.residents.length} resident${unit.residents.length === 1 ? "" : "s"}`
                                : "Vacant"}
                            </Text>
                          </View>
                          <Feather
                            name={active ? "check-circle" : "circle"}
                            size={18}
                            color={active ? tint : muted}
                          />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
              {blocksLoading && (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={tint} />
                  <Text style={[styles.helper, { color: muted }]}>
                    Loading units...
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showGuardianPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowGuardianPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: cardBg, borderColor: borderCol },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: textColor }]}>
                Select guardian
              </Text>
              <TouchableOpacity
                onPress={() => setShowGuardianPicker(false)}
                style={[styles.iconBtn, { borderColor: borderCol }]}
              >
                <Feather name="x" size={16} color={textColor} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.helper, { color: muted, marginBottom: 12 }]}>
              Guardians must be active, non-minor residents of the same unit.
            </Text>
            <ScrollView style={{ maxHeight: 420 }}>
              {guardians.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Feather name="users" size={22} color={muted} />
                  <Text
                    style={[
                      styles.helper,
                      { color: muted, textAlign: "center" },
                    ]}
                  >
                    No eligible guardians found for this unit.
                  </Text>
                </View>
              ) : (
                guardians.map((resident) => {
                  const active = guardianId === resident.id;
                  return (
                    <TouchableOpacity
                      key={resident.id}
                      onPress={() => {
                        setGuardianId(resident.id);
                        setShowGuardianPicker(false);
                        if (errors.guardianId)
                          setErrors((prev) => ({
                            ...prev,
                            guardianId: undefined,
                          }));
                      }}
                      style={[
                        styles.guardianRow,
                        {
                          backgroundColor: active ? `${tint}15` : fieldBg,
                          borderColor: active ? tint : borderCol,
                        },
                      ]}
                    >
                      <View>
                        <Text style={[styles.unitNumber, { color: textColor }]}>
                          {resident.name}
                        </Text>
                        <Text style={[styles.unitMeta, { color: muted }]}>
                          {resident.email}
                        </Text>
                      </View>
                      <Feather
                        name={active ? "check-circle" : "circle"}
                        size={18}
                        color={active ? tint : muted}
                      />
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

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
  title: { fontSize: 20, fontWeight: "700", letterSpacing: -0.3 },
  subtitle: { fontSize: 12, marginTop: 1 },
  roleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  roleBadgeText: { fontSize: 11, fontWeight: "700" },
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  helper: { fontSize: 12.5, lineHeight: 18 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: { fontSize: 12, fontWeight: "700" },
  selector: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectorLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  selectorLabel: { fontSize: 12, fontWeight: "700" },
  selectorValue: { fontSize: 14, fontWeight: "500", marginTop: 2 },
  inlineError: { color: "#EF4444", fontSize: 12, marginTop: 6 },
  dualRow: { flexDirection: "row", gap: 10 },
  flexField: { flex: 1 },
  toggleRow: { flexDirection: "row" },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  toggleText: { fontSize: 13, fontWeight: "600" },
  infoBox: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 4 },
  infoTitle: { fontSize: 13, fontWeight: "700" },
  infoText: { fontSize: 12.5, lineHeight: 18 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalCard: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderBottomWidth: 0,
    maxHeight: "88%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  modalTitle: { fontSize: 16, fontWeight: "700" },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  blockGroup: { marginBottom: 14, gap: 10 },
  blockName: { fontSize: 14, fontWeight: "700" },
  unitGrid: { gap: 8 },
  unitRow: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  unitNumber: { fontSize: 14, fontWeight: "700" },
  unitMeta: { fontSize: 12, marginTop: 2 },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
  },
  emptyBox: { alignItems: "center", gap: 8, paddingVertical: 20 },
  guardianRow: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
});
