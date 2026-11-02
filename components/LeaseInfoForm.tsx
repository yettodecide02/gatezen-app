import React, { useMemo } from "react";
import { Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";

interface LeaseInfoFormProps {
  leaseStartDate: string | null;
  leaseEndDate: string | null;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
  textColor: string;
  muted: string;
  borderCol: string;
  cardBg: string;
  tint: string;
  isDark: boolean;
}

export default function LeaseInfoForm({
  leaseStartDate,
  leaseEndDate,
  onStartDateChange,
  onEndDateChange,
  textColor,
  muted,
  borderCol,
  cardBg,
  tint,
  isDark,
}: LeaseInfoFormProps) {
  const [showStartPicker, setShowStartPicker] = React.useState(false);
  const [showEndPicker, setShowEndPicker] = React.useState(false);

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Select date";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const isValid = useMemo(() => {
    if (!leaseStartDate || !leaseEndDate) return false;
    return new Date(leaseEndDate) > new Date(leaseStartDate);
  }, [leaseStartDate, leaseEndDate]);

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: textColor }]}>
        Lease Information
      </Text>

      <View style={styles.dateRow}>
        <TouchableOpacity
          onPress={() => setShowStartPicker(true)}
          style={[
            styles.dateField,
            {
              borderColor: borderCol,
              backgroundColor: cardBg,
            },
          ]}
        >
          <View style={styles.dateFieldContent}>
            <Text
              style={[
                styles.dateFieldLabel,
                { color: leaseStartDate ? textColor : muted },
              ]}
            >
              {leaseStartDate ? "Start:" : "Start date"}
            </Text>
            <Text
              style={[
                styles.dateFieldValue,
                { color: leaseStartDate ? textColor : muted },
              ]}
            >
              {formatDate(leaseStartDate)}
            </Text>
          </View>
          <Feather name="calendar" size={16} color={tint} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setShowEndPicker(true)}
          style={[
            styles.dateField,
            {
              borderColor: borderCol,
              backgroundColor: cardBg,
            },
          ]}
        >
          <View style={styles.dateFieldContent}>
            <Text
              style={[
                styles.dateFieldLabel,
                { color: leaseEndDate ? textColor : muted },
              ]}
            >
              {leaseEndDate ? "End:" : "End date"}
            </Text>
            <Text
              style={[
                styles.dateFieldValue,
                { color: leaseEndDate ? textColor : muted },
              ]}
            >
              {formatDate(leaseEndDate)}
            </Text>
          </View>
          <Feather name="calendar" size={16} color={tint} />
        </TouchableOpacity>
      </View>

      {!isValid && leaseStartDate && leaseEndDate && (
        <Text style={[styles.error, { color: "#ef4444" }]}>
          End date must be after start date
        </Text>
      )}

      {/* Date Picker Modals */}
      <DatePickerModal
        visible={showStartPicker}
        onDismiss={() => setShowStartPicker(false)}
        onDateSelected={(date) => {
          onStartDateChange(date);
          setShowStartPicker(false);
        }}
        isDark={isDark}
      />

      <DatePickerModal
        visible={showEndPicker}
        onDismiss={() => setShowEndPicker(false)}
        onDateSelected={(date) => {
          onEndDateChange(date);
          setShowEndPicker(false);
        }}
        isDark={isDark}
      />
    </View>
  );
}

function DatePickerModal({
  visible,
  onDismiss,
  onDateSelected,
  isDark,
}: {
  visible: boolean;
  onDismiss: () => void;
  onDateSelected: (date: string) => void;
  isDark: boolean;
}) {
  const today = new Date().toISOString().split("T")[0];
  const [selectedDate, setSelectedDate] = React.useState(today);

  const adjustDate = (months: number) => {
    try {
      const d = new Date(selectedDate || today);
      d.setMonth(d.getMonth() + months);
      setSelectedDate(d.toISOString().split("T")[0]);
    } catch {}
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View
          style={[
            styles.modalContent,
            { backgroundColor: isDark ? "#1a1a1a" : "#fff" },
          ]}
        >
          <Text
            style={[
              styles.modalTitle,
              { color: isDark ? "#e2e8f0" : "#1e293b" },
            ]}
          >
            Select Date
          </Text>

          <View style={styles.dateInputContainer}>
            <Text
              style={[
                styles.dateInputLabel,
                { color: isDark ? "#94a3b8" : "#64748b" },
              ]}
            >
              Date (YYYY-MM-DD)
            </Text>
            <TextInput
              style={[
                styles.dateInput,
                {
                  borderColor: isDark
                    ? "rgba(255,255,255,0.1)"
                    : "rgba(0,0,0,0.1)",
                  backgroundColor: isDark ? "#111" : "#f8fafc",
                  color: isDark ? "#e2e8f0" : "#1e293b",
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                },
              ]}
              value={selectedDate}
              onChangeText={setSelectedDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={isDark ? "#64748b" : "#94a3b8"}
            />
          </View>

          {/* Quick duration presets */}
          <View style={{ flexDirection: "row", gap: 6, marginVertical: 8 }}>
            {[
              { label: "Today", action: () => setSelectedDate(today) },
              { label: "+1M", action: () => adjustDate(1) },
              { label: "+6M", action: () => adjustDate(6) },
              { label: "+1Y", action: () => adjustDate(12) },
            ].map((p, i) => (
              <TouchableOpacity
                key={i}
                onPress={p.action}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 6,
                  backgroundColor: isDark ? "#2a2a2a" : "#e2e8f0",
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    color: isDark ? "#e2e8f0" : "#1e293b",
                    fontWeight: "600",
                  }}
                >
                  {p.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.modalButtons}>
            <TouchableOpacity onPress={onDismiss} style={styles.cancelBtn}>
              <Text
                style={[
                  styles.btnText,
                  { color: isDark ? "#94a3b8" : "#64748b" },
                ]}
              >
                Cancel
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => onDateSelected(selectedDate)}
              style={[styles.confirmBtn, { backgroundColor: "#3b82f6" }]}
            >
              <Text style={styles.confirmBtnText}>Select</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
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
  dateRow: {
    flexDirection: "row",
    gap: 8,
  },
  dateField: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 8,
  },
  dateFieldContent: {
    flex: 1,
  },
  dateFieldLabel: {
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 2,
  },
  dateFieldValue: {
    fontSize: 13,
    fontWeight: "500",
  },
  error: {
    fontSize: 12,
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    gap: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
  },
  dateInputContainer: {
    gap: 6,
  },
  dateInputLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  dateInput: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 8,
  },
  dateInputValue: {
    fontSize: 14,
    fontWeight: "500",
  },
  modalButtons: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
  },
  btnText: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#fff",
    textAlign: "center",
  },
});
