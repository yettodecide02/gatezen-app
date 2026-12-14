// @ts-nocheck
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useResponsive } from "@/hooks/useResponsive";
import { setUser, logout } from "@/lib/auth";
import { useAppContext } from "@/contexts/AppContext";
import { queryKeys } from "@/lib/queryKeys";
import {
  fetchResidentProfile,
  updateResidentProfile,
} from "@/lib/queries/resident";
import Toast from "@/components/Toast";
import ConfirmModal from "@/components/ConfirmModal";
import ScreenHeader from "@/components/ScreenHeader";
import { useToast } from "@/hooks/useToast";

export default function Profile() {
  const insets = useSafeAreaInsets();
  const {
    bg,
    cardBg,
    text,
    muted,
    tint,
    tintText,
    tintSoft,
    borderCol,
    btnTextColor,
    cardShadow,
  } = useThemeColors();
  const { horizontalPadding, contentMaxWidth } = useResponsive();

  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [nameErr, setNameErr] = useState("");
  const [phoneErr, setPhoneErr] = useState("");
  const { toast, showSuccess, showError, hideToast } = useToast();

  const queryClient = useQueryClient();
  const { user, token, refreshUser } = useAppContext();

  const { data: profileData, isLoading: loading } = useQuery({
    queryKey: queryKeys.resident.profile(user?.id ?? ""),
    queryFn: () =>
      fetchResidentProfile(token, user!.id, user!.communityId as string),
    enabled: !!user?.id,
    staleTime: 15 * 60 * 1000,
  });

  const profile = {
    id: profileData?.id ?? user?.id ?? "",
    name: profileData?.name ?? user?.name ?? "",
    email: profileData?.email ?? user?.email ?? "",
    block: profileData?.blockName ?? user?.blockName ?? user?.block ?? "",
    unit: profileData?.unitNumber ?? user?.unitNumber ?? user?.unit ?? "",
    communityName: profileData?.communityName ?? user?.communityName ?? "",
    phone: profileData?.phone ?? user?.phone ?? "",
  };

  const saveProfileMutation = useMutation({
    mutationFn: (payload: { name: string; phone?: string | null }) =>
      updateResidentProfile(token, payload),
    onSuccess: async (data) => {
      const cached = user;
      if (cached)
        await setUser({ ...cached, name: data.name, phone: data.phone });
      await refreshUser();
      queryClient.invalidateQueries({
        queryKey: queryKeys.resident.profile(user?.id ?? ""),
      });
      showSuccess("Profile updated!");
      setEditing(false);
    },
    onError: () => showError("Failed to update profile."),
    onSettled: () => setSaving(false),
  });

  const handleSave = async () => {
    let valid = true;
    if (!editName.trim()) {
      setNameErr("Name cannot be empty");
      valid = false;
    } else setNameErr("");
    if (editPhone?.trim() && !/^\+?[\d\s\-()]{7,15}$/.test(editPhone.trim())) {
      setPhoneErr("Enter a valid phone number");
      valid = false;
    } else setPhoneErr("");
    if (!valid) return;
    setSaving(true);
    saveProfileMutation.mutate({
      name: editName.trim(),
      phone: editPhone?.trim() || null,
    });
  };

  const startEditing = () => {
    setEditName(profile.name);
    setEditPhone(profile.phone);
    setNameErr("");
    setPhoneErr("");
    setEditing(true);
  };

  const confirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      router.replace("/auth/login");
    } catch {
      showError("Logout failed.");
      setLoggingOut(false);
    } finally {
      setShowLogoutConfirm(false);
    }
  };

  const getInitials = (name) =>
    name
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator size="large" color={tintText} />
      </View>
    );
  }

  const INFO_ROWS = [
    { icon: "mail", label: "Email", value: profile.email },
    { icon: "phone", label: "Phone", value: profile.phone || "—" },
    { icon: "home", label: "Community", value: profile.communityName || "—" },
    { icon: "layers", label: "Block", value: profile.block || "—" },
    { icon: "hash", label: "Unit", value: profile.unit || "—" },
  ];

  const bottomClearance = Math.max(insets.bottom, 10) + 92;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: bg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScreenHeader
        title="Profile"
        subtitle="Account & residency details"
        showBack={false}
        icon="user"
        rightElement={
          <View style={{ flexDirection: "row", gap: 8 }}>
            {editing && (
              <Pressable
                onPress={handleSave}
                disabled={saving}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 5,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 12,
                  backgroundColor: saving ? tint + "80" : tint,
                }}
              >
                <Feather name="check" size={14} color={btnTextColor} />
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "700",
                    color: btnTextColor,
                  }}
                >
                  {saving ? "Saving…" : "Save"}
                </Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => (editing ? setEditing(false) : startEditing())}
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                backgroundColor: tintSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather
                name={editing ? "x" : "edit-2"}
                size={16}
                color={tintText}
              />
            </Pressable>
            <Pressable
              onPress={() => setShowLogoutConfirm(true)}
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                backgroundColor: "rgba(239,68,68,0.12)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather name="log-out" size={16} color="#EF4444" />
            </Pressable>
          </View>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: horizontalPadding,
          paddingTop: 18,
          paddingBottom: bottomClearance,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: contentMaxWidth, gap: 16 }}>
          {/* Avatar Card */}
          <View
            style={[
              cardShadow,
              {
                backgroundColor: cardBg,
                borderRadius: 20,
                borderWidth: 1,
                borderColor: borderCol,
                padding: 20,
                alignItems: "center",
                gap: 6,
              },
            ]}
          >
            <View
              style={{
                width: 74,
                height: 74,
                borderRadius: 24,
                backgroundColor: tintSoft,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 4,
              }}
            >
              <Text
                style={{ fontSize: 26, fontWeight: "800", color: tintText }}
              >
                {getInitials(profile.name || "R")}
              </Text>
            </View>

            {editing ? (
              <View style={{ alignItems: "center", width: "100%" }}>
                <TextInput
                  value={editName}
                  onChangeText={(v) => {
                    setEditName(v);
                    if (nameErr) setNameErr("");
                  }}
                  style={{
                    fontSize: 20,
                    fontWeight: "700",
                    color: text,
                    textAlign: "center",
                    borderBottomWidth: 2,
                    borderBottomColor: nameErr ? "#EF4444" : tint,
                    paddingBottom: 4,
                    minWidth: 180,
                    maxWidth: "100%",
                  }}
                  placeholder="Your name"
                  placeholderTextColor={muted}
                />
                {!!nameErr && (
                  <Text
                    style={{ fontSize: 12, color: "#EF4444", marginTop: 4 }}
                  >
                    {nameErr}
                  </Text>
                )}
              </View>
            ) : (
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: "800",
                  color: text,
                  textAlign: "center",
                }}
                numberOfLines={1}
              >
                {profile.name}
              </Text>
            )}

            <Text
              style={{ fontSize: 13, color: muted, textAlign: "center" }}
              numberOfLines={1}
            >
              {profile.email}
            </Text>

            {(profile.block || profile.unit) && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  backgroundColor: tintSoft,
                  paddingHorizontal: 12,
                  paddingVertical: 5,
                  borderRadius: 20,
                  marginTop: 4,
                }}
              >
                <Feather name="home" size={12} color={tintText} />
                <Text
                  style={{ fontSize: 12, fontWeight: "700", color: tintText }}
                  numberOfLines={1}
                >
                  {[
                    profile.block ? `Block ${profile.block}` : null,
                    profile.unit ? `Unit ${profile.unit}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </View>
            )}
          </View>

          {/* Info Card */}
          <View
            style={[
              cardShadow,
              {
                backgroundColor: cardBg,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: borderCol,
                overflow: "hidden",
              },
            ]}
          >
            {INFO_ROWS.map((row, idx) => (
              <View
                key={row.label}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  padding: 14,
                  gap: 12,
                  borderTopWidth: idx > 0 ? 1 : 0,
                  borderTopColor: borderCol,
                }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 11,
                    backgroundColor: tintSoft,
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Feather name={row.icon} size={16} color={tintText} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    style={{
                      fontSize: 11,
                      color: muted,
                      fontWeight: "600",
                      textTransform: "uppercase",
                      letterSpacing: 0.5,
                    }}
                  >
                    {row.label}
                  </Text>
                  {editing && row.label === "Phone" ? (
                    <View>
                      <TextInput
                        value={editPhone}
                        onChangeText={(v) => {
                          setEditPhone(v);
                          if (phoneErr) setPhoneErr("");
                        }}
                        style={{
                          fontSize: 15,
                          color: text,
                          fontWeight: "500",
                          marginTop: 2,
                          borderBottomWidth: 1.5,
                          borderBottomColor: phoneErr ? "#EF4444" : tint,
                          paddingBottom: 3,
                        }}
                        placeholder="+91 98765 43210"
                        placeholderTextColor={muted}
                        keyboardType="phone-pad"
                      />
                      {!!phoneErr && (
                        <Text
                          style={{
                            fontSize: 12,
                            color: "#EF4444",
                            marginTop: 3,
                          }}
                        >
                          {phoneErr}
                        </Text>
                      )}
                    </View>
                  ) : (
                    <Text
                      style={{
                        fontSize: 15,
                        color: text,
                        fontWeight: "600",
                        marginTop: 2,
                      }}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {row.value}
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </View>

          {/* My Vehicles Nav Row */}
          <Pressable
            onPress={() => router.push("/resident/vehicles")}
            style={({ pressed }) => [
              cardShadow,
              {
                backgroundColor: cardBg,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: borderCol,
                flexDirection: "row",
                alignItems: "center",
                padding: 14,
                gap: 12,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 11,
                backgroundColor: tintSoft,
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Feather name="truck" size={16} color={tintText} />
            </View>
            <Text
              style={{
                flex: 1,
                minWidth: 0,
                fontSize: 15,
                fontWeight: "700",
                color: text,
              }}
            >
              My Vehicles
            </Text>
            <Feather name="chevron-right" size={16} color={muted} />
          </Pressable>

          <Pressable
            onPress={() => setShowLogoutConfirm(true)}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: 14,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: "rgba(239,68,68,0.28)",
              backgroundColor: pressed
                ? "rgba(239,68,68,0.16)"
                : "rgba(239,68,68,0.08)",
            })}
          >
            <Feather name="log-out" size={16} color="#EF4444" />
            <Text style={{ fontSize: 15, fontWeight: "700", color: "#EF4444" }}>
              Logout
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <ConfirmModal
        visible={showLogoutConfirm}
        title="Logout"
        message="Are you sure you want to log out?"
        confirmLabel={loggingOut ? "Logging out…" : "Logout"}
        cancelLabel="Cancel"
        onConfirm={confirmLogout}
        onCancel={() => setShowLogoutConfirm(false)}
        confirmColor="#EF4444"
      />
      <Toast {...toast} onHide={hideToast} />
    </KeyboardAvoidingView>
  );
}
