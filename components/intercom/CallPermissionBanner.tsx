// @ts-nocheck
import React, { useCallback, useEffect, useState } from "react";
import { AppState, Platform, Pressable, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useThemeColors } from "@/hooks/useThemeColors";
import {
  getCallDisplayPermissions,
  openFullScreenIntentSettings,
  openOverlaySettings,
} from "@/lib/intercom";
import type { CallDisplayPermissions } from "@/lib/intercom";

export function CallPermissionBanner() {
  const { cardBg, text, muted, tint, borderCol } = useThemeColors();
  const [perms, setPerms] = useState<CallDisplayPermissions | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const check = useCallback(async () => {
    if (Platform.OS !== "android") return;
    const res = await getCallDisplayPermissions();
    setPerms(res);
  }, []);

  useEffect(() => {
    check();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => sub.remove();
  }, [check]);

  if (Platform.OS !== "android" || dismissed || !perms) return null;

  const needsOverlay = !perms.canDrawOverlays;
  const needsFullScreen = perms.sdkInt >= 34 && !perms.canUseFullScreenIntent;

  if (!needsOverlay && !needsFullScreen) return null;

  return (
    <View
      style={{
        backgroundColor: cardBg,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: tint + "45",
        padding: 14,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: tint + "18",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name="phone-incoming" size={16} color={tint} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 13, fontWeight: "700", color: text }}>
            Show incoming call screen when app is closed
          </Text>
          <Text style={{ fontSize: 12, color: muted, marginTop: 2, lineHeight: 17 }}>
            Allow CGate to display incoming intercom calls over other apps and on
            the lock screen.
          </Text>
        </View>
        <Pressable onPress={() => setDismissed(true)} hitSlop={8}>
          <Feather name="x" size={16} color={muted} />
        </Pressable>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {needsOverlay && (
          <Pressable
            onPress={openOverlaySettings}
            style={({ pressed }) => ({
              backgroundColor: tint,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 8,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text style={{ fontSize: 12, fontWeight: "600", color: "#fff" }}>
              Allow Display Over Apps
            </Text>
          </Pressable>
        )}
        {needsFullScreen && (
          <Pressable
            onPress={openFullScreenIntentSettings}
            style={({ pressed }) => ({
              backgroundColor: needsOverlay ? borderCol : tint,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 8,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "600",
                color: needsOverlay ? text : "#fff",
              }}
            >
              Allow Full-Screen Alerts
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
