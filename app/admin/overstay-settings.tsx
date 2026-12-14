// app/admin/overstay-settings.tsx
import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ComponentProps } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import LoadingButton from "@/components/LoadingButton";
import ScreenHeader from "@/components/ScreenHeader";
import { SkeletonCard } from "@/components/SkeletonLoader";
import Toast from "@/components/Toast";
import { useResponsive } from "@/hooks/useResponsive";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useToast } from "@/hooks/useToast";
import {
  DEFAULT_OVERSTAY_LIMITS,
  fetchOverstayLimits,
  formatDuration,
  saveOverstayLimits,
  type OverstayLimits,
} from "@/lib/overstayLimits";

type FeatherIconName = ComponentProps<typeof Feather>["name"];
type VisitorTypeKey = keyof OverstayLimits;

interface VisitorTypeMeta {
  key: VisitorTypeKey;
  label: string;
  sub: string;
  icon: FeatherIconName;
}

const TYPES: VisitorTypeMeta[] = [
  {
    key: "DELIVERY",
    label: "Delivery",
    sub: "Couriers, food delivery, parcels",
    icon: "package",
  },
  {
    key: "GUEST",
    label: "Guest",
    sub: "Personal visitors, friends & family",
    icon: "user",
  },
  {
    key: "STAFF",
    label: "Staff / Worker",
    sub: "Housekeeping, maintenance workers",
    icon: "briefcase",
  },
  {
    key: "CAB_AUTO",
    label: "Cab / Auto",
    sub: "Taxi, auto-rickshaw, ride-hailing",
    icon: "navigation",
  },
  {
    key: "OTHER",
    label: "Other / Default",
    sub: "Any unclassified visitor type",
    icon: "users",
  },
];

const PRESETS: Record<VisitorTypeKey, number[]> = {
  DELIVERY: [5, 10, 15, 20, 30],
  GUEST: [60, 120, 240, 360, 480],
  STAFF: [120, 240, 360, 480, 600],
  CAB_AUTO: [5, 10, 15, 20, 30],
  OTHER: [60, 120, 240, 360, 480],
};

const STEPS: Record<VisitorTypeKey, number> = {
  DELIVERY: 5,
  GUEST: 30,
  STAFF: 30,
  CAB_AUTO: 5,
  OTHER: 30,
};

const MIN_LIMIT = 5;
const MAX_LIMIT = 1440; // 24 hrs

function toInputMap(source: OverstayLimits): Record<VisitorTypeKey, string> {
  return {
    DELIVERY: String(source.DELIVERY),
    GUEST: String(source.GUEST),
    STAFF: String(source.STAFF),
    CAB_AUTO: String(source.CAB_AUTO),
    OTHER: String(source.OTHER),
  };
}

export default function OverstaySettings() {
  const c = useThemeColors();
  const { horizontalPadding, contentMaxWidth, isCompact } = useResponsive();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const [limits, setLimits] = useState<OverstayLimits>({
    ...DEFAULT_OVERSTAY_LIMITS,
  });
  const [original, setOriginal] = useState<OverstayLimits>({
    ...DEFAULT_OVERSTAY_LIMITS,
  });
  const [inputVals, setInputVals] = useState<Record<VisitorTypeKey, string>>(
    () => toInputMap(DEFAULT_OVERSTAY_LIMITS),
  );

  const { toast, showSuccess, showError, hideToast } = useToast();

  const { data: fetchedLimits, isLoading: loading } = useQuery({
    queryKey: ["admin", "overstayLimits"],
    queryFn: fetchOverstayLimits,
    staleTime: 30 * 60 * 1000,
  });

  useEffect(() => {
    if (!fetchedLimits) return;
    setLimits(fetchedLimits);
    setOriginal(fetchedLimits);
    setInputVals(toInputMap(fetchedLimits));
  }, [fetchedLimits]);

  const setLimit = (key: VisitorTypeKey, val: number) => {
    const clamped = Math.max(MIN_LIMIT, Math.min(MAX_LIMIT, val));
    setLimits((prev) => ({ ...prev, [key]: clamped }));
    setInputVals((prev) => ({ ...prev, [key]: String(clamped) }));
  };

  const handleInputChange = (key: VisitorTypeKey, text: string) => {
    const digitsOnly = text.replace(/[^0-9]/g, "");
    setInputVals((prev) => ({ ...prev, [key]: digitsOnly }));
  };

  const handleInputBlur = (key: VisitorTypeKey) => {
    const num = parseInt(inputVals[key], 10);
    if (!Number.isNaN(num)) {
      setLimit(key, num);
    } else {
      setInputVals((prev) => ({ ...prev, [key]: String(limits[key]) }));
    }
  };

  const hasChanges = JSON.stringify(limits) !== JSON.stringify(original);

  const saveMutation = useMutation({
    mutationFn: () => saveOverstayLimits(limits),
    onSuccess: (result) => {
      if (result.ok) {
        setOriginal({ ...limits });
        queryClient.setQueryData(["admin", "overstayLimits"], { ...limits });
        showSuccess("Overstay limits saved successfully!");
      } else {
        showError(result.error || "Failed to save. Please try again.");
      }
    },
    onError: () => showError("Failed to save. Please try again."),
  });

  const handleSave = () => saveMutation.mutate();

  const handleReset = () => {
    setLimits({ ...DEFAULT_OVERSTAY_LIMITS });
    setInputVals(toInputMap(DEFAULT_OVERSTAY_LIMITS));
  };

  const saveHeaderAction = (
    <Pressable
      onPress={handleSave}
      disabled={saveMutation.isPending || !hasChanges}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      style={({ pressed }) => [
        styles.headerSaveBtn,
        {
          backgroundColor: hasChanges ? c.tint : c.fieldBg,
          borderColor: hasChanges ? c.tint : c.borderCol,
          opacity: pressed && hasChanges ? 0.85 : 1,
        },
      ]}
    >
      {saveMutation.isPending ? (
        <ActivityIndicator size="small" color={c.btnTextColor} />
      ) : (
        <>
          <Feather
            name="save"
            size={14}
            color={hasChanges ? c.btnTextColor : c.muted}
          />
          <Text
            style={[
              styles.headerSaveText,
              { color: hasChanges ? c.btnTextColor : c.muted },
            ]}
          >
            Save
          </Text>
        </>
      )}
    </Pressable>
  );

  if (loading) {
    return (
      <View style={[styles.screen, { backgroundColor: c.bg }]}>
        <ScreenHeader
          title="Overstay Limits"
          subtitle="Set allowed time per visitor type"
        />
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
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <ScreenHeader
        title="Overstay Limits"
        subtitle="Set allowed time per visitor type"
        rightElement={saveHeaderAction}
      />

      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: horizontalPadding,
            paddingTop: 14,
            paddingBottom: insets.bottom + 36,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.contentInner,
              { maxWidth: contentMaxWidth, alignSelf: "center" },
            ]}
          >
            {/* Info notice */}
            <View
              style={[
                styles.infoBanner,
                {
                  backgroundColor: c.tintSoft,
                  borderColor: c.tint + "2A",
                },
              ]}
            >
              <Feather
                name="info"
                size={15}
                color={c.tintText}
                style={{ marginTop: 2 }}
              />
              <Text style={[styles.infoBannerText, { color: c.textSecondary }]}>
                Changes apply immediately to new overstay checks. Existing active
                alerts remain unaffected.
              </Text>
            </View>

            {/* Unsaved changes bar */}
            {hasChanges && (
              <View
                style={[
                  styles.changesBanner,
                  {
                    backgroundColor: c.cardBg,
                    borderColor: c.warning + "66",
                  },
                ]}
              >
                <View
                  style={[
                    styles.changesIconWrap,
                    { backgroundColor: c.warning + "1A" },
                  ]}
                >
                  <Feather name="alert-circle" size={14} color={c.warning} />
                </View>
                <Text
                  style={[styles.changesBannerText, { color: c.text }]}
                  numberOfLines={1}
                >
                  Unsaved changes
                </Text>
                <TouchableOpacity
                  onPress={handleReset}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={[
                    styles.inlineResetBtn,
                    { backgroundColor: c.fieldBg, borderColor: c.borderCol },
                  ]}
                >
                  <Text style={[styles.inlineResetText, { color: c.text }]}>
                    Reset
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Visitor type limit cards */}
            {TYPES.map((t) => {
              const val = limits[t.key] ?? DEFAULT_OVERSTAY_LIMITS[t.key];
              const step = STEPS[t.key];
              const presets = PRESETS[t.key];
              const changed = val !== original[t.key];

              return (
                <View
                  key={t.key}
                  style={[
                    styles.card,
                    c.cardShadow,
                    {
                      backgroundColor: c.cardBg,
                      borderColor: changed ? c.tint : c.borderCol,
                    },
                  ]}
                >
                  {/* Card header */}
                  <View style={styles.cardHeader}>
                    <View
                      style={[
                        styles.typeIcon,
                        {
                          backgroundColor: changed ? c.tintSoft : c.fieldBg,
                          borderColor: changed ? c.tint + "30" : c.borderCol,
                        },
                      ]}
                    >
                      <Feather
                        name={t.icon}
                        size={18}
                        color={changed ? c.tintText : c.textSecondary}
                      />
                    </View>

                    <View style={styles.typeTitleCol}>
                      <View style={styles.typeLabelRow}>
                        <Text
                          style={[styles.typeLabel, { color: c.text }]}
                          numberOfLines={1}
                        >
                          {t.label}
                        </Text>
                        {changed && (
                          <View
                            style={[
                              styles.changedBadge,
                              { backgroundColor: c.tintSoft },
                            ]}
                          >
                            <Text
                              style={[
                                styles.changedBadgeText,
                                { color: c.tintText },
                              ]}
                            >
                              Edited
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text
                        style={[styles.typeSub, { color: c.muted }]}
                        numberOfLines={2}
                      >
                        {t.sub}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.currentVal,
                        {
                          backgroundColor: changed ? c.tintSoft : c.fieldBg,
                          borderColor: changed ? c.tint + "35" : c.borderCol,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.currentValText,
                          { color: changed ? c.tintText : c.text },
                        ]}
                        numberOfLines={1}
                      >
                        {formatDuration(val)}
                      </Text>
                    </View>
                  </View>

                  {/* Stepper control */}
                  <View
                    style={[
                      styles.stepperRow,
                      {
                        backgroundColor: c.fieldBg,
                        borderColor: c.borderCol,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      onPress={() => setLimit(t.key, val - step)}
                      disabled={val <= MIN_LIMIT}
                      accessibilityLabel={`Decrease ${t.label} limit`}
                      style={[
                        styles.stepBtn,
                        {
                          backgroundColor: c.cardBg,
                          borderColor: c.borderCol,
                          opacity: val <= MIN_LIMIT ? 0.4 : 1,
                        },
                      ]}
                    >
                      <Feather name="minus" size={17} color={c.text} />
                    </TouchableOpacity>

                    <View style={styles.stepInputWrap}>
                      <TextInput
                        style={[
                          styles.stepInput,
                          { color: c.text, fontSize: isCompact ? 20 : 22 },
                        ]}
                        value={inputVals[t.key] ?? String(val)}
                        onChangeText={(text) => handleInputChange(t.key, text)}
                        onBlur={() => handleInputBlur(t.key)}
                        keyboardType="number-pad"
                        selectTextOnFocus
                        maxLength={4}
                      />
                      <Text style={[styles.stepUnit, { color: c.muted }]}>
                        minutes
                      </Text>
                    </View>

                    <TouchableOpacity
                      onPress={() => setLimit(t.key, val + step)}
                      disabled={val >= MAX_LIMIT}
                      accessibilityLabel={`Increase ${t.label} limit`}
                      style={[
                        styles.stepBtn,
                        {
                          backgroundColor: c.cardBg,
                          borderColor: c.borderCol,
                          opacity: val >= MAX_LIMIT ? 0.4 : 1,
                        },
                      ]}
                    >
                      <Feather name="plus" size={17} color={c.text} />
                    </TouchableOpacity>
                  </View>

                  {/* Quick presets */}
                  <View style={styles.presetsSection}>
                    <Text style={[styles.presetsLabel, { color: c.muted }]}>
                      Quick select
                    </Text>
                    <View style={styles.presetsRow}>
                      {presets.map((p) => {
                        const active = val === p;
                        return (
                          <TouchableOpacity
                            key={p}
                            onPress={() => setLimit(t.key, p)}
                            style={[
                              styles.presetChip,
                              {
                                backgroundColor: active ? c.tint : c.fieldBg,
                                borderColor: active ? c.tint : c.borderCol,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.presetChipText,
                                {
                                  color: active
                                    ? c.btnTextColor
                                    : c.textSecondary,
                                },
                              ]}
                              numberOfLines={1}
                            >
                              {formatDuration(p)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  {/* Undo row when modified */}
                  {changed && (
                    <View
                      style={[
                        styles.originalHint,
                        { borderTopColor: c.borderCol },
                      ]}
                    >
                      <Feather name="rotate-ccw" size={12} color={c.muted} />
                      <Text
                        style={[styles.originalHintText, { color: c.muted }]}
                        numberOfLines={1}
                      >
                        Saved: {formatDuration(original[t.key])}
                      </Text>
                      <TouchableOpacity
                        onPress={() => setLimit(t.key, original[t.key])}
                        hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
                      >
                        <Text
                          style={[styles.undoText, { color: c.tintText }]}
                        >
                          Undo
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })}

            {/* Reset to defaults */}
            <TouchableOpacity
              onPress={handleReset}
              activeOpacity={0.75}
              style={[
                styles.resetCard,
                c.cardShadow,
                {
                  backgroundColor: c.cardBg,
                  borderColor: c.borderCol,
                },
              ]}
            >
              <View
                style={[
                  styles.resetIcon,
                  { backgroundColor: c.fieldBg, borderColor: c.borderCol },
                ]}
              >
                <Feather name="rotate-ccw" size={16} color={c.textSecondary} />
              </View>
              <View style={styles.resetBody}>
                <Text style={[styles.resetLabel, { color: c.text }]}>
                  Reset to Defaults
                </Text>
                <Text
                  style={[styles.resetSub, { color: c.muted }]}
                  numberOfLines={2}
                >
                  Delivery 10m · Guest 4h · Staff 10h · Cab 15m · Other 2h
                </Text>
              </View>
              <Feather name="chevron-right" size={16} color={c.muted} />
            </TouchableOpacity>

            {/* Primary Save CTA when edited */}
            {hasChanges && (
              <LoadingButton
                label="Save All Changes"
                loadingLabel="Saving limits..."
                icon="save"
                bgColor={c.tint}
                textColor={c.btnTextColor}
                loading={saveMutation.isPending}
                onPress={handleSave}
                style={{ marginTop: 4 }}
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Toast {...toast} onHide={hideToast} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  contentInner: {
    width: "100%",
    gap: 12,
  },
  headerSaveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  headerSaveText: {
    fontSize: 13,
    fontWeight: "700",
  },
  infoBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  infoBannerText: {
    fontSize: 12.5,
    flex: 1,
    lineHeight: 19,
  },
  changesBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  changesIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  changesBannerText: {
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
  },
  inlineResetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  inlineResetText: {
    fontSize: 12,
    fontWeight: "600",
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  typeIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  typeTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  typeLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  typeLabel: {
    fontSize: 15,
    fontWeight: "700",
    flexShrink: 1,
  },
  typeSub: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  changedBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  changedBadgeText: {
    fontSize: 10.5,
    fontWeight: "700",
  },
  currentVal: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    flexShrink: 0,
  },
  currentValText: {
    fontSize: 13,
    fontWeight: "700",
  },
  stepperRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    padding: 6,
    gap: 8,
  },
  stepBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepInputWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 2,
  },
  stepInput: {
    fontWeight: "700",
    textAlign: "center",
    minWidth: 72,
    paddingVertical: 0,
  },
  stepUnit: {
    fontSize: 11,
    fontWeight: "500",
    marginTop: 1,
  },
  presetsSection: {
    gap: 6,
  },
  presetsLabel: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  presetsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  presetChip: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    minHeight: 34,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  originalHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  originalHintText: {
    fontSize: 11.5,
    flex: 1,
  },
  undoText: {
    fontSize: 12,
    fontWeight: "700",
  },
  resetCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
  },
  resetIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  resetBody: {
    flex: 1,
    minWidth: 0,
  },
  resetLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  resetSub: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
});
