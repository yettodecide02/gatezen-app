// @ts-nocheck
import React, { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri } from "expo-auth-session";
import { router } from "expo-router";
import { useThemeColors } from "@/hooks/useThemeColors";
import supabase from "@/lib/supabase";
import Toast from "@/components/Toast";
import { useToast } from "@/hooks/useToast";

WebBrowser.maybeCompleteAuthSession();

export default function GoogleSignin() {
  const { fieldBg, text, borderStrong, tint } = useThemeColors();
  const { toast, showError, hideToast } = useToast();
  const [busy, setBusy] = useState(false);

  const onPress = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const redirectTo = makeRedirectUri({
        scheme: "gatezenapp",
        path: "auth/callback",
      });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;
      if (!data?.url) throw new Error("No OAuth URL returned");

      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectTo,
      );

      if (result.type !== "success" || !result.url) return;

      const resultUrl = new URL(result.url);
      const code = resultUrl.searchParams.get("code");
      if (code) {
        const { error: exchangeError } =
          await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) throw exchangeError;
        router.replace("/auth/callback");
        return;
      }

      const hash = result.url.split("#")[1];
      if (hash) {
        const params = Object.fromEntries(new URLSearchParams(hash));
        if (params.access_token && params.refresh_token) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: params.access_token,
            refresh_token: params.refresh_token,
          });
          if (sessionError) throw sessionError;
          router.replace("/auth/callback");
          return;
        }
      }

      throw new Error("No authorization code or tokens found in redirect URL");
    } catch (err) {
      console.error("Google Sign-In Error:", err);
      showError(err?.message ?? "Google Sign-In failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Pressable
        disabled={busy}
        style={({ pressed }) => [
          styles.btn,
          {
            backgroundColor: fieldBg,
            borderColor: borderStrong,
            opacity: pressed || busy ? 0.75 : 1,
          },
        ]}
        onPress={onPress}
      >
        {busy ? (
          <ActivityIndicator size="small" color={tint} />
        ) : (
          <View style={styles.gBadge}>
            <Text style={styles.gLetter}>G</Text>
          </View>
        )}
        <Text style={[styles.btnText, { color: text }]} numberOfLines={1}>
          {busy ? "Connecting to Google…" : "Continue with Google"}
        </Text>
      </Pressable>
      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onHide={hideToast}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderWidth: 1,
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  gBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(15,23,42,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  gLetter: {
    fontSize: 13,
    fontWeight: "800",
    color: "#EA4335",
  },
  btnText: {
    fontWeight: "600",
    fontSize: 14.5,
  },
});
