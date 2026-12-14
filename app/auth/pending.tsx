// @ts-nocheck
import React, { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import axios from "axios";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useResponsive } from "@/hooks/useResponsive";
import { logout, getUser, getToken, setUser } from "@/lib/auth";
import { useAppContext } from "@/contexts/AppContext";
import { config } from "@/lib/config";
import LoadingButton from "@/components/LoadingButton";

export default function PendingScreen() {
  const [user, setUserState] = useState(null);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<
    "approved" | "still_pending" | null
  >(null);

  const insets = useSafeAreaInsets();
  const { refreshUser } = useAppContext();
  const {
    bg,
    cardBg,
    fieldBg,
    text,
    muted,
    tint,
    tintText,
    tintSoft,
    borderCol,
    btnTextColor,
    cardShadow,
  } = useThemeColors();
  const { isCompact, authMaxWidth, horizontalPadding } = useResponsive();

  useEffect(() => {
    (async () => {
      const userData = await getUser();
      setUserState(userData);
    })();
  }, []);

  const handleCheckApproval = async () => {
    setChecking(true);
    setCheckResult(null);
    try {
      const token = await getToken();
      if (!token) {
        router.replace("/auth/login");
        return;
      }
      const res = await axios.get(`${config.backendUrl}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const fresh = res.data?.data ?? res.data?.user ?? res.data;
      if (fresh && fresh.status === "REJECTED") {
        await logout();
        router.replace("/auth/login");
        return;
      }
      if (fresh && fresh.status !== "PENDING") {
        await setUser(fresh);
        await refreshUser();
        if (fresh.role === "ADMIN") router.replace("/admin");
        else if (fresh.role === "GATEKEEPER")
          router.replace("/gatekeeper/visitors");
        else router.replace("/(tabs)/home");
      } else setCheckResult("still_pending");
    } catch {
      setCheckResult("still_pending");
    } finally {
      setChecking(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: bg }]}
      contentContainerStyle={[
        styles.scrollContent,
        {
          paddingTop: Math.max(insets.top, 14) + 10,
          paddingBottom: Math.max(insets.bottom, 14) + 16,
          paddingHorizontal: horizontalPadding,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[
          styles.card,
          cardShadow,
          {
            maxWidth: authMaxWidth,
            backgroundColor: cardBg,
            borderColor: borderCol,
            padding: isCompact ? 18 : 26,
          },
        ]}
      >
        <View style={[styles.iconWrap, { backgroundColor: tintSoft }]}>
          <Feather name="clock" size={30} color={tintText} />
        </View>

        <Text style={[styles.title, { color: text }]}>
          Account Pending Approval
        </Text>
        <Text style={[styles.greeting, { color: muted }]}>
          Hello{" "}
          <Text style={{ color: tintText, fontWeight: "700" }}>
            {user?.name || "Resident"}
          </Text>{" "}
          — your registration is under review.
        </Text>
        <Text style={[styles.desc, { color: muted }]}>
          Please consult your community administrator for approval.
        </Text>

        <View style={styles.infoSection}>
          <View
            style={[
              styles.infoChip,
              { backgroundColor: fieldBg, borderColor: borderCol },
            ]}
          >
            <Feather name="mail" size={14} color={muted} />
            <Text
              style={[styles.infoText, { color: text }]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {user?.email || "Not available"}
            </Text>
          </View>
          <View
            style={[
              styles.infoChip,
              { backgroundColor: "#F59E0B15", borderColor: "#F59E0B35" },
            ]}
          >
            <Feather name="clock" size={14} color="#F59E0B" />
            <Text style={[styles.infoText, { color: "#F59E0B" }]}>
              Pending approval
            </Text>
          </View>
        </View>

        {checkResult === "still_pending" && (
          <View
            style={[
              styles.warningBanner,
              { backgroundColor: "#F59E0B15", borderColor: "#F59E0B40" },
            ]}
          >
            <Feather name="alert-circle" size={14} color="#F59E0B" />
            <Text style={styles.warningText}>
              Still pending — contact your community admin.
            </Text>
          </View>
        )}

        <View
          style={[
            styles.stepsCard,
            { backgroundColor: fieldBg, borderColor: borderCol },
          ]}
        >
          <Text style={[styles.stepsTitle, { color: text }]}>
            What happens next?
          </Text>
          {[
            "Contact your community head or building administrator",
            "Provide any residency verification if required",
            "Wait for your approval notification",
            "You'll get full access once approved",
          ].map((step, i) => (
            <View key={i} style={styles.stepRow}>
              <View style={[styles.stepNum, { backgroundColor: tintSoft }]}>
                <Text style={[styles.stepNumText, { color: tintText }]}>
                  {i + 1}
                </Text>
              </View>
              <Text style={[styles.stepText, { color: muted }]}>{step}</Text>
            </View>
          ))}
        </View>

        <LoadingButton
          label="Check Approval Status"
          loadingLabel="Checking…"
          loading={checking}
          icon="refresh-cw"
          bgColor={tint}
          textColor={btnTextColor}
          onPress={handleCheckApproval}
        />

        <TouchableOpacity
          onPress={async () => {
            await logout();
            router.replace("/auth/login");
          }}
          style={[styles.btnOutline, { borderColor: borderCol }]}
          activeOpacity={0.75}
        >
          <Feather name="log-out" size={16} color={text} />
          <Text style={[styles.btnOutlineText, { color: text }]} numberOfLines={1}>
            Logout & Try Different Account
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    width: "100%",
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    gap: 13,
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  title: {
    fontSize: 21,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.4,
  },
  greeting: { fontSize: 14.5, textAlign: "center", lineHeight: 20 },
  desc: { fontSize: 13.5, lineHeight: 19, textAlign: "center" },
  infoSection: { width: "100%", gap: 8 },
  infoChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  infoText: { flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: "600" },
  warningBanner: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  warningText: { flex: 1, fontSize: 13, color: "#F59E0B", fontWeight: "600" },
  stepsCard: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 11,
  },
  stepsTitle: { fontSize: 14, fontWeight: "700" },
  stepRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
    flexShrink: 0,
  },
  stepNumText: { fontSize: 11, fontWeight: "700" },
  stepText: { flex: 1, minWidth: 0, fontSize: 13, lineHeight: 18 },
  btnOutline: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  btnOutlineText: { fontSize: 14, fontWeight: "600", flexShrink: 1 },
});
