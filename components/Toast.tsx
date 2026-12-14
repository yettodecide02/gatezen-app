import React, { useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";

export type ToastType = "error" | "success" | "warning" | "info";

const TOAST_CONFIG: Record<
  ToastType,
  {
    bg: string;
    border: string;
    icon: React.ComponentProps<typeof Feather>["name"];
  }
> = {
  success: { bg: "#059669", border: "#34D399", icon: "check-circle" },
  error: { bg: "#DC2626", border: "#FCA5A5", icon: "x-circle" },
  warning: { bg: "#D97706", border: "#FCD34D", icon: "alert-triangle" },
  info: { bg: "#0A7EA4", border: "#7DD3FC", icon: "info" },
};

interface ToastProps {
  visible: boolean;
  message: string;
  type: ToastType;
  onHide: () => void;
}

const Toast: React.FC<ToastProps> = ({ visible, message, type, onHide }) => {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(-120)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -120,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 0.92,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start(() => onHide());
  }, [translateY, opacity, scaleAnim, onHide]);

  useEffect(() => {
    if (visible) {
      const anim = Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          tension: 80,
          friction: 10,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
          tension: 80,
          friction: 10,
        }),
      ]);
      anim.start();

      const duration = type === "error" || type === "warning" ? 4500 : 3000;
      timerRef.current = setTimeout(dismiss, duration);
      return () => {
        anim.stop();
        if (timerRef.current) clearTimeout(timerRef.current);
      };
    }
  }, [visible, type, message, dismiss, translateY, opacity, scaleAnim]);

  if (!visible) return null;

  const cfg = TOAST_CONFIG[type] ?? TOAST_CONFIG.info;
  const maxToastW = Math.min(width - 28, 480);
  const minToastW = Math.min(width * 0.72, 260);

  return (
    <View
      style={[styles.container, { paddingTop: Math.max(insets.top, 10) + 6 }]}
      pointerEvents="box-none"
    >
      <Animated.View
        style={[
          styles.toast,
          {
            backgroundColor: cfg.bg,
            borderLeftColor: cfg.border,
            maxWidth: maxToastW,
            minWidth: minToastW,
            transform: [{ translateY }, { scale: scaleAnim }],
            opacity,
          },
        ]}
      >
        <Feather name={cfg.icon} size={19} color="#fff" style={styles.icon} />
        <Text style={styles.message} numberOfLines={3}>
          {message}
        </Text>
        <TouchableOpacity
          onPress={dismiss}
          style={styles.closeBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Feather name="x" size={16} color="rgba(255,255,255,0.88)" />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
    alignItems: "center",
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 16,
    borderLeftWidth: 4,
    marginHorizontal: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 10,
  },
  icon: { marginRight: 10, flexShrink: 0 },
  message: {
    flex: 1,
    minWidth: 0,
    color: "#ffffff",
    fontSize: 13.5,
    fontWeight: "600",
    lineHeight: 19,
  },
  closeBtn: { marginLeft: 10, flexShrink: 0 },
});

export default Toast;
