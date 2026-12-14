// @ts-nocheck
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import axios from "axios";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getUser, isAuthed, logout, setToken, setUser } from "@/lib/auth";
import { useAppContext } from "@/contexts/AppContext";
import GoogleSignin from "@/components/GoogleSignin";
import Toast from "@/components/Toast";
import FormField from "@/components/FormField";
import LoadingButton from "@/components/LoadingButton";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useResponsive } from "@/hooks/useResponsive";
import { useToast } from "@/hooks/useToast";
import { config } from "@/lib/config";
import { registerForPushNotifications } from "@/lib/notifications";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [emailErr, setEmailErr] = useState("");
  const [passwordErr, setPasswordErr] = useState("");
  const pwRef = useRef<TextInput>(null);

  const insets = useSafeAreaInsets();
  const { toast, showError, showSuccess, hideToast } = useToast();
  const { refreshUser } = useAppContext();
  const {
    bg,
    cardBg,
    fieldBg,
    text,
    muted,
    tint,
    tintText,
    iconColor,
    borderCol,
    btnTextColor,
    cardShadow,
  } = useThemeColors();
  const { isCompact, authMaxWidth, horizontalPadding } = useResponsive();

  useEffect(() => {
    (async () => {
      if (await isAuthed()) {
        const u = await getUser<{ status?: string; role?: string }>();
        if (u?.status === "REJECTED") {
          await logout();
          return;
        }
        if (u?.status === "PENDING") router.replace("/auth/pending");
        else if (u?.role === "ADMIN") router.replace("/admin");
        else if (u?.role === "GATEKEEPER")
          router.replace("/gatekeeper/visitors");
        else router.replace("/(tabs)/home");
      }
    })();
  }, []);

  const validate = () => {
    let valid = true;
    if (!email.trim()) {
      setEmailErr("Email is required");
      valid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailErr("Enter a valid email");
      valid = false;
    } else setEmailErr("");
    if (!password) {
      setPasswordErr("Password is required");
      valid = false;
    } else setPasswordErr("");
    return valid;
  };

  const submit = useCallback(async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      const res = await axios.post(`${config.backendUrl}/auth/login`, {
        email: email.trim(),
        password,
      });
      if (!res?.data?.jwttoken) {
        showError("Login succeeded but no token returned.");
        return;
      }
      await setToken(res.data.jwttoken);
      const user = res.data.user ?? null;
      if (user) await setUser(user);
      await refreshUser();
      registerForPushNotifications(res.data.jwttoken).catch(() => {});
      showSuccess("Welcome back!");
      if (user?.status === "REJECTED") {
        await logout();
        showError("Your account registration was rejected.");
        return;
      }
      if (user?.status === "PENDING") router.replace("/auth/pending");
      else if (user?.role === "ADMIN") router.replace("/admin");
      else if (user?.role === "GATEKEEPER")
        router.replace("/gatekeeper/visitors");
      else router.replace("/(tabs)/home");
    } catch (err: any) {
      const status = err?.response?.status;
      const code = err?.code;
      if (status === 401 || status === 400)
        showError("Invalid email or password.");
      else if (code === "ERR_NETWORK")
        showError("Cannot reach server. Check your connection.");
      else
        showError(
          err?.response?.data?.error ?? "Login failed. Please try again.",
        );
    } finally {
      setLoading(false);
    }
  }, [email, password]);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: bg }]}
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
          {/* Brand */}
          <View style={[styles.brandRow, { marginBottom: isCompact ? 14 : 20 }]}>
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

          <Text
            style={[
              styles.heading,
              {
                color: text,
                fontSize: isCompact ? 20 : 22,
                marginBottom: isCompact ? 16 : 20,
              },
            ]}
          >
            Sign in to your account
          </Text>

          <FormField
            label="Email address"
            icon="mail"
            required
            error={emailErr}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (emailErr) setEmailErr("");
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            returnKeyType="next"
            onSubmitEditing={() => pwRef.current?.focus()}
            placeholder="you@example.com"
            fieldBg={fieldBg}
            borderCol={borderCol}
            textColor={text}
            iconColor={iconColor}
            tint={tint}
          />

          <FormField
            ref={pwRef}
            label="Password"
            icon="lock"
            required
            error={passwordErr}
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              if (passwordErr) setPasswordErr("");
            }}
            secureTextEntry={!showPw}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            returnKeyType="done"
            onSubmitEditing={submit}
            placeholder="Your password"
            rightIcon={showPw ? "eye-off" : "eye"}
            onRightIconPress={() => setShowPw((s) => !s)}
            fieldBg={fieldBg}
            borderCol={borderCol}
            textColor={text}
            iconColor={iconColor}
            tint={tint}
          />

          <View style={styles.forgotRow}>
            <Text
              style={[styles.link, { color: tintText }]}
              onPress={() => router.push("/auth/forgot-password")}
            >
              Forgot password?
            </Text>
          </View>

          <LoadingButton
            label="Sign In"
            loadingLabel="Signing in…"
            loading={loading}
            icon="log-in"
            bgColor={tint}
            textColor={btnTextColor}
            onPress={submit}
            style={styles.submitBtn}
          />

          <View style={styles.dividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: borderCol }]} />
            <Text style={[styles.dividerText, { color: muted }]}>OR</Text>
            <View style={[styles.dividerLine, { backgroundColor: borderCol }]} />
          </View>

          <GoogleSignin />

          <View style={styles.foot}>
            <Text style={[styles.footText, { color: muted }]}>
              New here?{" "}
              <Text
                style={[styles.link, { color: tintText }]}
                onPress={() => router.replace("/auth/register")}
              >
                Create an account
              </Text>
            </Text>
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
  container: { flex: 1 },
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
  },
  logoBadge: {
    width: 44,
    height: 44,
    borderRadius: 13,
    flexShrink: 0,
  },
  brandName: {
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  brandSub: {
    fontSize: 12,
    marginTop: 1,
  },
  heading: {
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  forgotRow: {
    alignItems: "flex-end",
    marginTop: -4,
    marginBottom: 14,
  },
  link: {
    fontWeight: "600",
    fontSize: 13.5,
  },
  submitBtn: {
    marginBottom: 12,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.6,
  },
  foot: {
    marginTop: 16,
    alignItems: "center",
  },
  footText: {
    fontSize: 14,
  },
});
