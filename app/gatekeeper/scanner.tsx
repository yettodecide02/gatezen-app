// @ts-nocheck
import React, { useCallback, useEffect, useState } from "react";
import {
  Text,
  View,
  Pressable,
  Vibration,
  ActivityIndicator,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsFocused } from "@react-navigation/native";
import { Camera, CameraView } from "expo-camera";
import { Feather } from "@expo/vector-icons";
import axios from "axios";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useThemeColor } from "@/hooks/useThemeColor";
import { useToast } from "@/hooks/useToast";
import Toast from "@/components/Toast";
import { useAppContext } from "@/contexts/AppContext";
import { config } from "@/lib/config";
import { router } from "expo-router";

export default function GatekeeperScanner() {
  const isFocused = useIsFocused();
  const theme = useColorScheme() ?? "light";
  const isDark = theme === "dark";
  const bg = useThemeColor({}, "background");
  const text = useThemeColor({}, "text");
  const tint = useThemeColor({}, "tint");
  const insets = useSafeAreaInsets();
  const muted = isDark ? "#94A3B8" : "#64748B";
  const borderCol = isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)";
  const cardBg = isDark ? "#1A1A1A" : "#FFFFFF";

  const { toast, showError, showSuccess, hideToast } = useToast();
  const { user, token } = useAppContext();
  const [hasPermission, setHasPermission] = useState(null);
  const [scanning, setScanning] = useState(true);
  const [lastScan, setLastScan] = useState(null);
  const [visitor, setVisitor] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      const { status } = await Camera.requestCameraPermissionsAsync();
      setHasPermission(status === "granted");
    })();
  }, []);

  const resetScan = useCallback(() => {
    setScanning(true);
    setLastScan(null);
    setVisitor(null);
  }, []);

  const handleBarCodeScanned = useCallback(
    async ({ data }) => {
      if (!scanning || data === lastScan) return;
      // Block scans until the auth data has loaded to avoid a stale/wrong communityId
      if (!user?.communityId) {
        showError("Still loading user data. Please try again.");
        return;
      }
      setLastScan(data);
      setScanning(false);
      Vibration.vibrate(100);
      try {
        let visitorId = data;
        let communityId = user.communityId;
        if (data.includes("scan?id=")) {
          try {
            const url = new URL(data);
            visitorId = url.searchParams.get("id") || "";
            communityId = url.searchParams.get("communityId") || communityId;
          } catch {
            const params = new URLSearchParams(
              data.includes("?") ? data.split("?")[1] : data,
            );
            visitorId = params.get("id") || "";
            communityId = params.get("communityId") || communityId;
          }
        } else if (data.includes(":")) {
          const parts = data.split(":");
          visitorId = parts[0];
          communityId = parts[1] || communityId;
        }
        if (!visitorId) throw new Error("Invalid QR code");
        setLoading(true);
        const res = await axios.get(`${config.backendUrl}/gatekeeper/scan`, {
          params: { id: visitorId, communityId },
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        setVisitor(res.data.visitor);
      } catch (e) {
        showError(
          e?.response?.data?.error ||
            e?.response?.data?.message ||
            "Visitor not found or QR invalid",
        );
        resetScan();
      } finally {
        setLoading(false);
      }
    },
    [scanning, lastScan, user?.communityId, token, resetScan],
  );

  // ── No permission yet ──────────────────────────────────────────
  if (hasPermission === null) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator size="large" color={tint} />
        <Text style={{ color: muted, marginTop: 12 }}>
          Requesting camera access…
        </Text>
      </View>
    );
  }

  if (!hasPermission) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: bg,
          alignItems: "center",
          justifyContent: "center",
          padding: 32,
          gap: 14,
        }}
      >
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: "#EF444415",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name="camera-off" size={28} color="#EF4444" />
        </View>
        <Text
          style={{
            fontSize: 18,
            fontWeight: "700",
            color: text,
            textAlign: "center",
          }}
        >
          Camera Access Denied
        </Text>
        <Text style={{ fontSize: 13, color: muted, textAlign: "center" }}>
          Please enable camera permissions in your device settings to scan QR
          codes.
        </Text>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
          <Pressable
            onPress={async () => {
              const { status } = await Camera.requestCameraPermissionsAsync();
              setHasPermission(status === "granted");
            }}
            style={({ pressed }) => ({
              paddingHorizontal: 16,
              paddingVertical: 10,
              borderRadius: 10,
              backgroundColor: tint,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13 }}>
              Grant Permission
            </Text>
          </Pressable>
          <Pressable
            onPress={() => Linking.openSettings().catch(() => {})}
            style={({ pressed }) => ({
              paddingHorizontal: 16,
              paddingVertical: 10,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: borderCol,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text style={{ color: text, fontWeight: "600", fontSize: 13 }}>
              Open Settings
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ── Main scanner ───────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      {/* Camera */}
      {isFocused && (
        <CameraView
          style={{ flex: 1 }}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={
            scanning && !loading ? handleBarCodeScanned : undefined
          }
        >
        {/* Overlay */}
        <View
          pointerEvents={visitor ? "none" : "auto"}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.55)",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {/* Frame */}
          <View style={{ width: 220, height: 220, position: "relative" }}>
            {/* Corners */}
            {[
              { top: 0, left: 0 },
              { top: 0, right: 0 },
              { bottom: 0, left: 0 },
              { bottom: 0, right: 0 },
            ].map((pos, i) => (
              <View
                key={i}
                style={{
                  position: "absolute",
                  width: 28,
                  height: 28,
                  borderColor: tint,
                  borderTopWidth: i < 2 ? 3 : 0,
                  borderBottomWidth: i >= 2 ? 3 : 0,
                  borderLeftWidth: i === 0 || i === 2 ? 3 : 0,
                  borderRightWidth: i === 1 || i === 3 ? 3 : 0,
                  ...pos,
                }}
              />
            ))}
            {loading && (
              <View
                style={{
                  position: "absolute",
                  inset: 0,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ActivityIndicator size="large" color={tint} />
              </View>
            )}
          </View>
          <Text
            style={{ color: "#fff", fontSize: 13, marginTop: 16, opacity: 0.8 }}
          >
            {loading
              ? "Looking up visitor…"
              : scanning
                ? "Point camera at QR code"
                : "Processing…"}
          </Text>

          {/* ── Bottom hint + second vehicle search CTA ── */}
          <View
            style={{
              position: "absolute",
              bottom: Math.max(insets.bottom, 10) + 92,
              alignItems: "center",
              gap: 10,
              paddingHorizontal: 20,
            }}
          >
            <Text style={{ color: "rgba(255,255,255,0.45)", fontSize: 11 }}>
              Don't have a QR? Search by vehicle plate
            </Text>
            <Pressable
              onPress={() => router.push("/gatekeeper/vehicle-search")}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 7,
                paddingHorizontal: 20,
                paddingVertical: 10,
                borderRadius: 24,
                backgroundColor: "rgba(255,255,255,0.13)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.2)",
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Feather name="truck" size={15} color="#fff" />
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#fff" }}>
                Search Vehicle Plate
              </Text>
            </Pressable>
          </View>
        </View>
      </CameraView>
      )}

      {/* ── Visitor result bottom sheet ── */}
      {visitor && (
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 100,
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 20,
            backgroundColor: "rgba(0,0,0,0.4)",
          }}
        >
          <View
            style={{
              width: "100%",
              backgroundColor: cardBg,
              borderRadius: 24,
              padding: 20,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                marginBottom: 12,
              }}
            >
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: tint + "18",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="user-check" size={22} color={tint} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "700", color: text }}>
                  {visitor.name || visitor.visitorName || "Visitor"}
                </Text>
                <Text style={{ fontSize: 12, color: muted }}>
                  {visitor.visitorType || "Guest"}
                  {(visitor.contact || visitor.phone) ? ` · ${visitor.contact || visitor.phone}` : ""}
                </Text>
              </View>
              <View
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 10,
                  backgroundColor: "#10B98120",
                }}
              >
                <Text
                  style={{ fontSize: 11, fontWeight: "700", color: "#10B981" }}
                >
                  ✓ VALID
                </Text>
              </View>
            </View>

            {(visitor.unitNumber || visitor.unit) && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  marginBottom: 12,
                }}
              >
                <Feather name="map-pin" size={12} color={muted} />
                <Text style={{ fontSize: 12, color: muted }}>
                  Unit {visitor.unitNumber || visitor.unit?.number || visitor.unit}{" "}
                  {(visitor.blockName || visitor.block)
                    ? `· Block ${visitor.blockName || visitor.block?.name || visitor.block}`
                    : ""}
                </Text>
              </View>
            )}

            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable
                onPress={resetScan}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: borderCol,
                  alignItems: "center",
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: "600", color: muted }}>
                  Close
                </Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  if (!visitor?.id) return;
                  try {
                    setLoading(true);
                    await axios.post(
                      `${config.backendUrl}/gatekeeper`,
                      { id: visitor.id, status: "checked_in" },
                      { headers: token ? { Authorization: `Bearer ${token}` } : {} }
                    );
                    showSuccess("Entry allowed & recorded");
                    resetScan();
                  } catch (err: any) {
                    showError(err?.response?.data?.error || "Failed to record entry");
                  } finally {
                    setLoading(false);
                  }
                }}
                style={{
                  flex: 2,
                  paddingVertical: 12,
                  borderRadius: 12,
                  backgroundColor: tint,
                  alignItems: "center",
                }}
              >
                <Text
                  style={{ fontSize: 14, fontWeight: "700", color: "#fff" }}
                >
                  Allow Entry
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      <Toast {...toast} onHide={hideToast} />
    </View>
  );
}
