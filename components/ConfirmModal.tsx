/**
 * ConfirmModal — accessible destructive-action confirmation dialog.
 */
import React from "react";
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useThemeColors } from "@/hooks/useThemeColors";

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmColor?: string;
  icon?: React.ComponentProps<typeof Feather>["name"];
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmColor = "#EF4444",
  icon = "alert-triangle",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const { cardBg, fieldBg, text, muted, borderCol, elevatedShadow } =
    useThemeColors();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.card,
            elevatedShadow,
            { backgroundColor: cardBg, borderColor: borderCol },
          ]}
        >
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: `${confirmColor}18` },
            ]}
          >
            <Feather name={icon} size={28} color={confirmColor} />
          </View>
          <Text style={[styles.title, { color: text }]}>{title}</Text>
          <Text style={[styles.message, { color: muted }]}>{message}</Text>
          <View style={styles.actions}>
            <TouchableOpacity
              style={[
                styles.btn,
                styles.cancelBtn,
                { borderColor: borderCol, backgroundColor: fieldBg },
              ]}
              onPress={onCancel}
              disabled={loading}
              activeOpacity={0.75}
            >
              <Text
                style={[styles.btnText, { color: text }]}
                numberOfLines={1}
              >
                {cancelLabel}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.btn,
                { backgroundColor: confirmColor, opacity: loading ? 0.6 : 1 },
              ]}
              onPress={onConfirm}
              disabled={loading}
              activeOpacity={0.75}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text
                  style={[styles.btnText, { color: "#fff" }]}
                  numberOfLines={1}
                >
                  {confirmLabel}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.62)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 390,
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 8,
    letterSpacing: -0.2,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: 24,
  },
  actions: { flexDirection: "row", gap: 10, width: "100%" },
  btn: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  cancelBtn: { borderWidth: 1 },
  btnText: { fontWeight: "700", fontSize: 14 },
});
