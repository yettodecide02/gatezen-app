// @ts-nocheck
import React, { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import axios from "axios";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "@/components/Toast";
import FormField from "@/components/FormField";
import LoadingButton from "@/components/LoadingButton";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useResponsive } from "@/hooks/useResponsive";
import { useToast } from "@/hooks/useToast";
import { config } from "@/lib/config";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [stage, setStage] = useState<"email" | "otp" | "reset">("email");
  const [loading, setLoading] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [emailErr, setEmailErr] = useState("");
  const [otpErr, setOtpErr] = useState("");
  const [passwordErr, setPasswordErr] = useState("");

  const insets = useSafeAreaInsets();
  const { toast, showError, showSuccess, hideToast } = useToast();
  const {
    bg,
    cardBg,
    fieldBg,
    text,
    muted,
    tint,
    tintText,
    tintSoft,
    iconColor,
    borderCol,
    btnTextColor,
    cardShadow,
  } = useThemeColors();
  const { isCompact, authMaxWidth, horizontalPadding } = useResponsive();

  const STEPS = ["email", "otp", "reset"] as const;
  const stepIndex = STEPS.indexOf(stage);

  const validate = () => {
    if (stage === "email") {
      if (!email.trim()) {
        setEmailErr("Email address is required");
        return false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setEmailErr("Enter a valid email address");
        return false;
      }
      setEmailErr("");
    }
    if (stage === "otp") {
      if (!otp.trim()) {
        setOtpErr("Please enter the verification code");
        return false;
      }
      if (otp.trim().length !== 6) {
        setOtpErr("Code must be 6 digits");
        return false;
      }
      setOtpErr("");
    }
    if (stage === "reset") {
      if (!newPassword) {
        setPasswordErr("New password is required");
        return false;
      }
      if (newPassword.length < 8) {
        setPasswordErr("Password must be at least 8 characters");
        return false;
      }
      setPasswordErr("");
    }
    return true;
  };

  const submit = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      if (stage === "email") {
        const res = await axios.post(`${config.backendUrl}/auth/send-otp`, {
          email: email.trim(),
          operation: "password-reset",
        });
        showSuccess(
          res?.data?.message || "Verification code sent to your email.",
        );
        setStage("otp");
      } else if (stage === "otp") {
        const res = await axios.post(`${config.backendUrl}/auth/check-otp`, {
          email: email.trim(),
          otp: otp.trim(),
        });
        showSuccess(
          res?.data?.message || "Code verified — set your new password.",
        );
        setResetToken(res.data.resetToken || "");
        setStage("reset");
      } else {
        const res = await axios.post(
          `${config.backendUrl}/auth/password-reset`,
          { password: newPassword, resetToken },
        );
        showSuccess(
          res?.data?.message || "Password reset! You can now sign in.",
        );
        setTimeout(() => router.replace("/auth/login"), 1200);
      }
    } catch (e: any) {
      showError(
        e?.response?.data?.message ?? e?.message ?? "Something went wrong.",
      );
    } finally {
      setLoading(false);
    }
  };

  const STEP_META = {
    email: {
      icon: "key" as const,
      heading: "Reset your password",
      hint: "Enter the email linked to your account and we'll send a verification code.",
      btnLabel: "Send verification code",
      btnLoadingLabel: "Sending…",
    },
    otp: {
      icon: "hash" as const,
      heading: "Enter verification code",
      hint: `We sent a 6-digit code to ${email || "your email"}. Check your inbox.`,
      btnLabel: "Verify code",
      btnLoadingLabel: "Verifying…",
    },
    reset: {
      icon: "lock" as const,
      heading: "Set new password",
      hint: "Choose a strong password you haven't used before.",
      btnLabel: "Reset password",
      btnLoadingLabel: "Resetting…",
    },
  };
  const meta = STEP_META[stage];

  return (
    <KeyboardAvoidingView
      style={[styles.safeArea, { backgroundColor: bg }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, 14) + 8,
            paddingBottom: Math.max(insets.bottom, 14) + 12,
            paddingHorizontal: horizontalPadding,
          },
        ]}
        keyboardShouldPersistTaps="handled"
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
          <View style={styles.brandRow}>
            <Pressable
              onPress={() =>
                router.canGoBack()
                  ? router.back()
                  : router.replace("/auth/login")
              }
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Go back to sign in"
              style={({ pressed }) => ({
                padding: 6,
                borderRadius: 10,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Feather name="arrow-left" size={20} color={text} />
            </Pressable>
            <Image
              source={require("@/assets/images/icon.png")}
              style={styles.logoBadge}
              resizeMode="cover"
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.brandName, { color: text }]} numberOfLines={1}>
                CGate
              </Text>
              <Text style={[styles.brandSub, { color: muted }]} numberOfLines={1}>
                Community Portal
              </Text>
            </View>
          </View>

          <View style={styles.stepRow}>
            {STEPS.map((s, i) => (
              <View
                key={s}
                style={[
                  styles.stepDot,
                  {
                    backgroundColor: i <= stepIndex ? tint : borderCol,
                    width: i === stepIndex ? 28 : 10,
                  },
                ]}
              />
            ))}
          </View>

          <View style={[styles.iconCircle, { backgroundColor: tintSoft }]}>
            <Feather name={meta.icon} size={24} color={tintText} />
          </View>
          <Text style={[styles.heading, { color: text }]}>{meta.heading}</Text>
          <Text style={[styles.hint, { color: muted }]}>{meta.hint}</Text>

          {stage === "email" && (
            <FormField
              label="Email address"
              icon="mail"
              required
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (emailErr) setEmailErr("");
              }}
              error={emailErr}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={submit}
              placeholder="you@example.com"
              fieldBg={fieldBg}
              borderCol={borderCol}
              textColor={text}
              iconColor={iconColor}
              tint={tint}
            />
          )}
          {stage === "otp" && (
            <FormField
              label="Verification code"
              icon="hash"
              required
              value={otp}
              onChangeText={(v) => {
                setOtp(v);
                if (otpErr) setOtpErr("");
              }}
              error={otpErr}
              keyboardType="numeric"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={submit}
              placeholder="6-digit code"
              fieldBg={fieldBg}
              borderCol={borderCol}
              textColor={text}
              iconColor={iconColor}
              tint={tint}
            />
          )}
          {stage === "reset" && (
            <FormField
              label="New password"
              icon="lock"
              required
              value={newPassword}
              onChangeText={(v) => {
                setNewPassword(v);
                if (passwordErr) setPasswordErr("");
              }}
              error={passwordErr}
              secureTextEntry={!showPw}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              returnKeyType="done"
              onSubmitEditing={submit}
              placeholder="Min. 8 characters"
              rightIcon={showPw ? "eye-off" : "eye"}
              onRightIconPress={() => setShowPw((s) => !s)}
              fieldBg={fieldBg}
              borderCol={borderCol}
              textColor={text}
              iconColor={iconColor}
              tint={tint}
            />
          )}

          <LoadingButton
            label={meta.btnLabel}
            loadingLabel={meta.btnLoadingLabel}
            loading={loading}
            bgColor={tint}
            textColor={btnTextColor}
            onPress={submit}
            style={styles.submitBtn}
          />
          {stage !== "email" && (
            <LoadingButton
              label="← Back"
              bgColor={tintText}
              variant="ghost"
              size="sm"
              fullWidth={false}
              onPress={() => setStage(stage === "reset" ? "otp" : "email")}
              style={styles.backBtn}
            />
          )}

          <View style={[styles.foot, { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 }]}>
            <Text style={[styles.footText, { color: muted }]}>
              Remember your password?
            </Text>
            <Pressable
              onPress={() => router.replace("/auth/login")}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={[styles.link, { color: tintText }]}>Sign in</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onHide={hideToast}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scroll: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    width: "100%",
    borderRadius: 22,
    borderWidth: 1,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
  },
  logoBadge: { width: 44, height: 44, borderRadius: 13, flexShrink: 0 },
  brandName: { fontSize: 19, fontWeight: "800", letterSpacing: -0.3 },
  brandSub: { fontSize: 12, marginTop: 1 },
  stepRow: { flexDirection: "row", gap: 6, marginBottom: 16 },
  stepDot: { height: 6, borderRadius: 3 },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  heading: {
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  hint: { fontSize: 13.5, lineHeight: 20, marginBottom: 20 },
  submitBtn: { marginTop: 4 },
  backBtn: { marginTop: 8, alignSelf: "center" },
  foot: { marginTop: 18, alignItems: "center" },
  footText: { fontSize: 14 },
  link: { fontWeight: "600" },
});
