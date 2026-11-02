import React, { useMemo } from "react";
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  FlatList,
} from "react-native";
import { Feather } from "@expo/vector-icons";

interface Guardian {
  id: string;
  name: string;
  email: string;
}

interface MinorGuardianPickerProps {
  selectedGuardianId: string | null;
  guardians: Guardian[];
  onSelectGuardian: (guardianId: string) => void;
  textColor: string;
  muted: string;
  borderCol: string;
  cardBg: string;
  tint: string;
  isDark: boolean;
}

export default function MinorGuardianPicker({
  selectedGuardianId,
  guardians,
  onSelectGuardian,
  textColor,
  muted,
  borderCol,
  cardBg,
  tint,
  isDark,
}: MinorGuardianPickerProps) {
  const [showModal, setShowModal] = React.useState(false);

  const selectedGuardian = useMemo(
    () => guardians.find((g) => g.id === selectedGuardianId),
    [selectedGuardianId, guardians],
  );

  return (
    <>
      <View style={styles.container}>
        <Text style={[styles.label, { color: textColor }]}>Guardian</Text>
        <TouchableOpacity
          onPress={() => setShowModal(true)}
          style={[
            styles.selectorField,
            {
              borderColor: borderCol,
              backgroundColor: cardBg,
            },
          ]}
        >
          <Text
            style={[
              styles.selectorValue,
              { color: selectedGuardian ? textColor : muted },
            ]}
          >
            {selectedGuardian ? selectedGuardian.name : "Select a guardian"}
          </Text>
          <Feather name="chevron-down" size={16} color={tint} />
        </TouchableOpacity>
      </View>

      <Modal visible={showModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: isDark ? "#1a1a1a" : "#fff" },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: textColor }]}>
                Select Guardian
              </Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Feather name="x" size={20} color={textColor} />
              </TouchableOpacity>
            </View>

            {guardians.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={[styles.emptyText, { color: muted }]}>
                  No eligible guardians in this unit
                </Text>
              </View>
            ) : (
              <FlatList
                data={guardians}
                keyExtractor={(item) => item.id}
                scrollEnabled
                style={styles.guardianList}
                renderItem={({ item }) => {
                  const isSelected = item.id === selectedGuardianId;
                  return (
                    <TouchableOpacity
                      onPress={() => {
                        onSelectGuardian(item.id);
                        setShowModal(false);
                      }}
                      style={[
                        styles.guardianItem,
                        {
                          backgroundColor: isSelected
                            ? `${tint}20`
                            : "transparent",
                          borderColor: isSelected ? tint : borderCol,
                        },
                      ]}
                    >
                      <View style={styles.guardianInfo}>
                        <Text
                          style={[
                            styles.guardianName,
                            {
                              color: textColor,
                              fontWeight: isSelected ? "600" : "500",
                            },
                          ]}
                        >
                          {item.name}
                        </Text>
                        <Text style={[styles.guardianEmail, { color: muted }]}>
                          {item.email}
                        </Text>
                      </View>
                      {isSelected && (
                        <Feather name="check" size={20} color={tint} />
                      )}
                    </TouchableOpacity>
                  );
                }}
              />
            )}

            <TouchableOpacity
              onPress={() => setShowModal(false)}
              style={[styles.closeBtn, { backgroundColor: tint }]}
            >
              <Text style={styles.closeBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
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
  selectorField: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 8,
  },
  selectorValue: {
    fontSize: 14,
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
    maxHeight: "60%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  emptyState: {
    paddingVertical: 32,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 14,
  },
  guardianList: {
    marginVertical: 12,
  },
  guardianItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderRadius: 8,
  },
  guardianInfo: {
    flex: 1,
  },
  guardianName: {
    fontSize: 14,
    marginBottom: 2,
  },
  guardianEmail: {
    fontSize: 12,
  },
  closeBtn: {
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 12,
  },
  closeBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
});
