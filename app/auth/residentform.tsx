// @ts-nocheck
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
  FlatList,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import axios from "axios";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useResponsive } from "@/hooks/useResponsive";
import { useToast } from "@/hooks/useToast";
import Toast from "@/components/Toast";
import ScreenHeader from "@/components/ScreenHeader";
import LoadingButton from "@/components/LoadingButton";
import supabase from "@/lib/supabase";
import { setToken, setUser } from "@/lib/auth";
import { useAppContext } from "@/contexts/AppContext";
import { config } from "@/lib/config";

export default function ResidentForm() {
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
  } = useThemeColors();
  const { modalMaxWidth, contentMaxWidth, horizontalPadding } = useResponsive();
  const insets = useSafeAreaInsets();
  const { refreshUser } = useAppContext();

  const { toast, showError, showSuccess, hideToast } = useToast();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const passwordRef = useRef("");
  const [otp, setOtp] = useState("");
  const [selectedCommunity, setSelectedCommunity] = useState("");
  const [selectedBlock, setSelectedBlock] = useState("");
  const [selectedUnit, setSelectedUnit] = useState("");
  const [communities, setCommunities] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [units, setUnits] = useState([]);
  const [loadingCommunities, setLoadingCommunities] = useState(false);
  const [loadingBlocks, setLoadingBlocks] = useState(false);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [showCommunityModal, setShowCommunityModal] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [showUnitModal, setShowUnitModal] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase.auth.getUser();
        if (data?.user) {
          setName(data.user.user_metadata?.full_name || "");
          setEmail(data.user.email || "");
          if (!passwordRef.current) {
            passwordRef.current =
              Math.random().toString(36).slice(2) +
              Math.random().toString(36).slice(2) +
              "A1!";
          }
          setStep(2);
        }
      } catch (err) {
        console.error(err);
      }
    })();
  }, []);

  useEffect(() => {
    if (step === 2 && communities.length === 0) fetchCommunities();
  }, [step]);

  const fetchCommunities = async () => {
    setLoadingCommunities(true);
    try {
      const res = await axios.get(`${config.backendUrl}/auth/communities`);
      if (res.data.success) setCommunities(res.data.data);
      else showError("Failed to load communities");
    } catch {
      showError("Error fetching communities");
    } finally {
      setLoadingCommunities(false);
    }
  };

  const fetchBlocks = async (cId) => {
    if (!cId) return;
    setLoadingBlocks(true);
    try {
      const res = await axios.get(
        `${config.backendUrl}/auth/communities/${cId}/blocks`,
      );
      if (res.data.success) setBlocks(res.data.data);
      else showError("Failed to load blocks");
    } catch {
      showError("Failed to load blocks");
    } finally {
      setLoadingBlocks(false);
    }
  };

  const fetchUnits = async (bId) => {
    if (!bId) return;
    setLoadingUnits(true);
    try {
      const res = await axios.get(
        `${config.backendUrl}/auth/blocks/${bId}/units`,
      );
      if (res.data.success) setUnits(res.data.data);
      else showError("Failed to load units");
    } catch {
      showError("Failed to load units");
    } finally {
      setLoadingUnits(false);
    }
  };

  const handleSelectCommunity = (id) => {
    setSelectedCommunity(id);
    setSelectedBlock("");
    setSelectedUnit("");
    setBlocks([]);
    setUnits([]);
    setShowCommunityModal(false);
    fetchBlocks(id);
  };
  const handleSelectBlock = (id) => {
    setSelectedBlock(id);
    setSelectedUnit("");
    setUnits([]);
    setShowBlockModal(false);
    fetchUnits(id);
  };
  const handleSelectUnit = (id) => {
    setSelectedUnit(id);
    setShowUnitModal(false);
  };

  const handleVerifyOTP = async () => {
    if (otp.length !== 6) {
      showError("Enter a valid 6-digit OTP");
      return;
    }
    setLoading(true);
    try {
      const res = await axios.post(`${config.backendUrl}/auth/check-otp`, {
        email,
        otp,
      });
      if (res.data.success) {
        setStep(2);
        showSuccess("OTP verified!");
      } else showError("Invalid OTP");
    } catch {
      showError("Failed to verify OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    setLoading(true);
    try {
      const res = await axios.post(`${config.backendUrl}/auth/send-otp`, {
        email,
        operation: "Sign-up",
      });
      if (res.data.success) showSuccess("OTP resent");
      else showError("Failed to resend OTP");
    } catch {
      showError("Error resending OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async () => {
    if (!selectedCommunity) {
      showError("Please select a community");
      return;
    }
    setLoading(true);
    try {
      const res = await axios.post(`${config.backendUrl}/auth/signup`, {
        name,
        email,
        password: passwordRef.current,
        communityId: selectedCommunity,
        blockId: selectedBlock || null,
        unitId: selectedUnit || null,
      });
      if (res.status === 201) {
        await setToken(res.data.jwttoken);
        const user = res.data.user ?? null;
        if (user) await setUser(user);
        await refreshUser();
        showSuccess("Registration successful!");
        if (user?.status === "PENDING") router.replace("/auth/pending");
        else router.replace("/(tabs)/home");
      } else showError("Registration failed");
    } catch (e) {
      showError(e?.response?.data?.error || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const communityName =
    communities.find((c) => c.id === selectedCommunity)?.name || "";
  const blockName =
    blocks.find((b) => b.id === selectedBlock)?.name ||
    blocks.find((b) => b.id === selectedBlock)?.number ||
    "";
  const unitName =
    units.find((u) => u.id === selectedUnit)?.number ||
    units.find((u) => u.id === selectedUnit)?.name ||
    "";

  const PickerModal = ({
    visible,
    onClose,
    items,
    onSelect,
    labelKey,
    title,
    loading: lLoad,
  }) => (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(2,6,23,0.6)",
          justifyContent: "flex-end",
          alignItems: "center",
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: modalMaxWidth,
            backgroundColor: cardBg,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom, 16) + 12,
            maxHeight: "72%",
            borderWidth: 1,
            borderColor: borderCol,
          }}
        >
          <View
            style={{
              width: 40,
              height: 4,
              borderRadius: 2,
              backgroundColor: "rgba(148,163,184,0.35)",
              alignSelf: "center",
              marginBottom: 12,
            }}
          />
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 12,
              gap: 10,
            }}
          >
            <Text
              style={{
                flex: 1,
                minWidth: 0,
                fontSize: 17,
                fontWeight: "700",
                color: text,
              }}
              numberOfLines={1}
            >
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: borderCol,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather name="x" size={16} color={text} />
            </Pressable>
          </View>
          {lLoad ? (
            <ActivityIndicator color={tint} style={{ paddingVertical: 24 }} />
          ) : (
            <FlatList
              data={items}
              keyExtractor={(i) => i.id}
              ItemSeparatorComponent={() => (
                <View style={{ height: 1, backgroundColor: borderCol }} />
              )}
              ListEmptyComponent={
                <Text
                  style={{
                    fontSize: 13,
                    color: muted,
                    textAlign: "center",
                    paddingVertical: 20,
                  }}
                >
                  No options available
                </Text>
              }
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => onSelect(item.id)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingVertical: 14,
                    gap: 10,
                  }}
                >
                  <Text
                    style={{
                      flex: 1,
                      minWidth: 0,
                      fontSize: 15,
                      color: text,
                      fontWeight: "500",
                    }}
                    numberOfLines={1}
                  >
                    {item[labelKey] || item.number || item.name}
                  </Text>
                  <Feather name="chevron-right" size={16} color={muted} />
                </Pressable>
              )}
            />
          )}
        </View>
      </View>
    </Modal>
  );

  const SelectorRow = ({
    label,
    requiredField,
    value,
    placeholder,
    icon,
    iconBg,
    iconColor,
    loadingState,
    onPress,
  }) => (
    <View>
      <Text
        style={{
          fontSize: 13,
          color: text,
          fontWeight: "600",
          marginBottom: 6,
        }}
      >
        {label}
        {requiredField && <Text style={{ color: "#EF4444" }}> *</Text>}
      </Text>
      <Pressable
        onPress={onPress}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: fieldBg,
          borderRadius: 14,
          borderWidth: 1.5,
          borderColor: borderCol,
          padding: 13,
          gap: 10,
        }}
      >
        <View
          style={{
            flex: 1,
            minWidth: 0,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
          }}
        >
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              backgroundColor: iconBg,
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Feather name={icon} size={15} color={iconColor} />
          </View>
          <Text
            style={{
              flex: 1,
              minWidth: 0,
              fontSize: 14.5,
              color: value ? text : muted,
              fontWeight: value ? "500" : "400",
            }}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {value || placeholder}
          </Text>
        </View>
        {loadingState ? (
          <ActivityIndicator size="small" color={tint} />
        ) : (
          <Feather
            name="chevron-down"
            size={16}
            color={muted}
            style={{ flexShrink: 0 }}
          />
        )}
      </Pressable>
    </View>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: bg }}
    >
      <ScreenHeader
        title="Complete Registration"
        subtitle={`Step ${step} of 2`}
        bottomContent={
          <View style={{ flexDirection: "row", gap: 6, paddingBottom: 12 }}>
            {[1, 2].map((s) => (
              <View
                key={s}
                style={{
                  height: 4,
                  flex: s === step ? 2 : 1,
                  borderRadius: 2,
                  backgroundColor: s <= step ? tint : borderCol,
                }}
              />
            ))}
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={{
          padding: horizontalPadding,
          paddingBottom: Math.max(insets.bottom, 16) + 24,
          alignItems: "center",
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={{
            width: "100%",
            maxWidth: contentMaxWidth ?? 520,
            backgroundColor: cardBg,
            borderRadius: 22,
            borderWidth: 1,
            borderColor: borderCol,
            padding: 20,
            gap: 16,
          }}
        >
          {step === 1 ? (
            <>
              <View style={{ alignItems: "center", gap: 6, paddingVertical: 6 }}>
                <View
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 18,
                    backgroundColor: tintSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Feather name="mail" size={24} color={tintText} />
                </View>
                <Text style={{ fontSize: 20, fontWeight: "800", color: text }}>
                  Verify Your Email
                </Text>
                <Text
                  style={{
                    fontSize: 13.5,
                    color: muted,
                    textAlign: "center",
                  }}
                >
                  Enter the 6-digit code sent to {email}
                </Text>
              </View>

              <View>
                <Text
                  style={{
                    fontSize: 12,
                    color: muted,
                    fontWeight: "600",
                    marginBottom: 6,
                  }}
                >
                  Verification Code
                </Text>
                <TextInput
                  value={otp}
                  onChangeText={setOtp}
                  placeholder="000000"
                  placeholderTextColor={muted}
                  keyboardType="number-pad"
                  maxLength={6}
                  style={{
                    backgroundColor: fieldBg,
                    borderRadius: 14,
                    borderWidth: 1.5,
                    borderColor: borderCol,
                    paddingHorizontal: 16,
                    paddingVertical: 14,
                    fontSize: 22,
                    fontWeight: "700",
                    color: text,
                    textAlign: "center",
                    letterSpacing: 8,
                  }}
                />
              </View>

              <LoadingButton
                label="Verify OTP"
                loadingLabel="Verifying…"
                loading={loading}
                bgColor={tint}
                textColor={btnTextColor}
                onPress={handleVerifyOTP}
              />

              <Pressable
                onPress={handleResendOTP}
                disabled={loading}
                style={{ alignItems: "center", paddingVertical: 4 }}
              >
                <Text
                  style={{ fontSize: 13.5, color: tintText, fontWeight: "700" }}
                >
                  Resend Code
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: 20, fontWeight: "800", color: text }}>
                  Select Your Unit
                </Text>
                <Text style={{ fontSize: 13.5, color: muted }}>
                  Choose your community, block, and unit
                </Text>
              </View>

              <SelectorRow
                label="Community"
                requiredField
                value={communityName}
                placeholder="Select community"
                icon="home"
                iconBg={tintSoft}
                iconColor={tintText}
                loadingState={loadingCommunities}
                onPress={() => setShowCommunityModal(true)}
              />

              {selectedCommunity !== "" && (
                <SelectorRow
                  label="Block"
                  value={blockName}
                  placeholder="Select block (optional)"
                  icon="grid"
                  iconBg="rgba(139,92,246,0.14)"
                  iconColor="#8B5CF6"
                  loadingState={loadingBlocks}
                  onPress={() => blocks.length > 0 && setShowBlockModal(true)}
                />
              )}

              {selectedBlock !== "" && (
                <SelectorRow
                  label="Unit"
                  value={unitName}
                  placeholder="Select unit (optional)"
                  icon="hash"
                  iconBg="rgba(16,185,129,0.14)"
                  iconColor="#10B981"
                  loadingState={loadingUnits}
                  onPress={() => units.length > 0 && setShowUnitModal(true)}
                />
              )}

              <LoadingButton
                label="Complete Registration"
                loadingLabel="Submitting…"
                loading={loading}
                disabled={!selectedCommunity}
                bgColor={tint}
                textColor={btnTextColor}
                onPress={handleComplete}
                style={{ marginTop: 4 }}
              />
            </>
          )}
        </View>
      </ScrollView>

      <PickerModal
        visible={showCommunityModal}
        onClose={() => setShowCommunityModal(false)}
        items={communities}
        onSelect={handleSelectCommunity}
        labelKey="name"
        title="Select Community"
        loading={loadingCommunities}
      />
      <PickerModal
        visible={showBlockModal}
        onClose={() => setShowBlockModal(false)}
        items={blocks}
        onSelect={handleSelectBlock}
        labelKey="name"
        title="Select Block"
        loading={loadingBlocks}
      />
      <PickerModal
        visible={showUnitModal}
        onClose={() => setShowUnitModal(false)}
        items={units}
        onSelect={handleSelectUnit}
        labelKey="number"
        title="Select Unit"
        loading={loadingUnits}
      />
      <Toast {...toast} onHide={hideToast} />
    </KeyboardAvoidingView>
  );
}
