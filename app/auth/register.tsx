// @ts-nocheck
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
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

export default function RegisterScreen() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedCommunity, setSelectedCommunity] = useState("");
  const [selectedCommunityName, setSelectedCommunityName] = useState("");
  const [selectedBlock, setSelectedBlock] = useState("");
  const [selectedBlockName, setSelectedBlockName] = useState("");
  const [selectedUnit, setSelectedUnit] = useState("");
  const [selectedUnitName, setSelectedUnitName] = useState("");
  const [communities, setCommunities] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [units, setUnits] = useState([]);
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingCommunities, setLoadingCommunities] = useState(false);
  const [loadingBlocks, setLoadingBlocks] = useState(false);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [showCommunityModal, setShowCommunityModal] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [nameErr, setNameErr] = useState("");
  const [emailErr, setEmailErr] = useState("");
  const [passwordErr, setPasswordErr] = useState("");
  const [communityErr, setCommunityErr] = useState("");
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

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
  const { isCompact, authMaxWidth, modalMaxWidth, horizontalPadding } =
    useResponsive();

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
    fetchCommunities();
  }, []);

  const fetchCommunities = async () => {
    setLoadingCommunities(true);
    try {
      const res = await axios.get(`${config.backendUrl}/auth/communities`);
      if (res.data.success) {
        setCommunities(res.data.data);
        if (res.data.data.length === 0)
          showError("No communities available. Contact administrator.");
      } else showError("Failed to load communities");
    } catch {
      showError("Failed to load communities.");
    } finally {
      setLoadingCommunities(false);
    }
  };

  const fetchBlocks = async (communityId) => {
    if (!communityId) return;
    setLoadingBlocks(true);
    setBlocks([]);
    setUnits([]);
    setSelectedBlock("");
    setSelectedBlockName("");
    setSelectedUnit("");
    setSelectedUnitName("");
    try {
      const res = await axios.get(
        `${config.backendUrl}/auth/communities/${communityId}/blocks`,
      );
      if (res.data.success) setBlocks(res.data.data);
      else showError("Failed to load blocks");
    } catch {
      showError("Failed to load blocks.");
    } finally {
      setLoadingBlocks(false);
    }
  };

  const fetchUnits = async (blockId) => {
    if (!blockId) return;
    setLoadingUnits(true);
    setUnits([]);
    setSelectedUnit("");
    setSelectedUnitName("");
    try {
      const res = await axios.get(
        `${config.backendUrl}/auth/blocks/${blockId}/units`,
      );
      if (res.data.success) setUnits(res.data.data);
      else showError("Failed to load units");
    } catch {
      showError("Failed to load units.");
    } finally {
      setLoadingUnits(false);
    }
  };

  const handleCommunityChange = (communityId, communityName) => {
    setSelectedCommunity(communityId);
    setSelectedCommunityName(communityName);
    setShowCommunityModal(false);
    if (communityId) {
      fetchBlocks(communityId);
    } else {
      setBlocks([]);
      setUnits([]);
      setSelectedBlock("");
      setSelectedBlockName("");
      setSelectedUnit("");
      setSelectedUnitName("");
    }
  };

  const validate = () => {
    let ok = true;
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!name.trim()) {
      setNameErr("Full name is required");
      ok = false;
    } else setNameErr("");
    if (!email.trim()) {
      setEmailErr("Email address is required");
      ok = false;
    } else if (!emailRe.test(email.trim())) {
      setEmailErr("Enter a valid email address");
      ok = false;
    } else setEmailErr("");
    if (!selectedCommunity) {
      setCommunityErr("Please select your community");
      ok = false;
    } else setCommunityErr("");
    if (!password) {
      setPasswordErr("Password is required");
      ok = false;
    } else if (password.length < 8) {
      setPasswordErr("Password must be at least 8 characters");
      ok = false;
    } else setPasswordErr("");
    return ok;
  };

  const submit = useCallback(async () => {
    if (!validate()) return;
    if (communities.length === 0) {
      showError("No communities available. Contact administrator.");
      return;
    }
    setLoading(true);
    try {
      const trimmedName = name.trim();
      const trimmedEmail = email.trim().toLowerCase();
      try {
        const existing = await axios.get(
          `${config.backendUrl}/auth/existing-user`,
          { params: { email: trimmedEmail } },
        );
        if (existing.data.exists) {
          showError("User with this email already exists. Please login.");
          return;
        }
      } catch {}
      const res = await axios.post(`${config.backendUrl}/auth/signup`, {
        name: trimmedName,
        email: trimmedEmail,
        password,
        communityId: selectedCommunity,
        blockId: selectedBlock || null,
        unitId: selectedUnit || null,
      });
      if (res.status !== 201) {
        showError("Registration failed");
        return;
      }
      await setToken(res.data.jwttoken);
      const user = res.data.user ?? null;
      if (user) await setUser(user);
      await refreshUser();
      showSuccess("Registration successful! Welcome to CGate.");
      if (user?.status === "PENDING") router.replace("/auth/pending");
      else router.replace("/(tabs)/home");
    } catch (e) {
      showError(
        e?.response?.data?.error || e?.message || "Registration failed",
      );
    } finally {
      setLoading(false);
    }
  }, [
    name,
    email,
    password,
    selectedCommunity,
    selectedBlock,
    selectedUnit,
    communities,
  ]);

  const DropdownField = ({
    label,
    icon,
    value,
    placeholder,
    onPress,
    loading: l,
    disabled,
    error,
    requiredField = false,
  }) => (
    <View style={styles.fieldGroup}>
      {label && (
        <Text style={[styles.fieldLabel, { color: text }]} numberOfLines={1}>
          {label}
          {requiredField && <Text style={{ color: "#EF4444" }}> *</Text>}
        </Text>
      )}
      <TouchableOpacity
        style={[
          styles.field,
          {
            backgroundColor: fieldBg,
            borderColor: error ? "#EF4444" : borderCol,
            opacity: disabled && !l ? 0.65 : 1,
          },
        ]}
        onPress={onPress}
        disabled={l || disabled}
        activeOpacity={0.75}
      >
        {l ? (
          <ActivityIndicator size="small" color={iconColor} />
        ) : (
          <Feather
            name={icon}
            size={18}
            color={error ? "#EF4444" : iconColor}
            style={{ flexShrink: 0 }}
          />
        )}
        <Text
          style={[styles.dropdownText, { color: value ? text : muted }]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {l ? "Loading…" : value || placeholder}
        </Text>
        <Feather
          name="chevron-down"
          size={16}
          color={muted}
          style={{ flexShrink: 0 }}
        />
      </TouchableOpacity>
      {!!error && (
        <View style={styles.errRow}>
          <Feather name="alert-circle" size={12} color="#EF4444" />
          <Text style={styles.errText}>{error}</Text>
        </View>
      )}
    </View>
  );

  const SelectModal = ({
    visible,
    title,
    data,
    onClose,
    onSelect,
    keyField = "id",
    labelField = "name",
  }) => (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View
          style={[
            styles.modalContainer,
            {
              backgroundColor: cardBg,
              borderColor: borderCol,
              maxWidth: modalMaxWidth,
              paddingBottom: Math.max(insets.bottom, 16) + 12,
            },
          ]}
        >
          <View style={styles.modalHandle} />
          <View style={[styles.modalHeader, { borderBottomColor: borderCol }]}>
            <Text style={[styles.modalTitle, { color: text }]} numberOfLines={1}>
              {title}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.modalCloseBtn, { borderColor: borderCol }]}
            >
              <Feather name="x" size={16} color={text} />
            </TouchableOpacity>
          </View>
          <FlatList
            data={data}
            keyExtractor={(item) => item[keyField]}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.modalItem, { borderBottomColor: borderCol }]}
                onPress={() => onSelect(item)}
              >
                <Text
                  style={[styles.modalItemText, { color: text }]}
                  numberOfLines={1}
                >
                  {item[labelField]}
                </Text>
                <Feather name="chevron-right" size={16} color={muted} />
              </TouchableOpacity>
            )}
            ListEmptyComponent={() => (
              <View style={styles.modalEmpty}>
                <Text style={[styles.modalEmptyText, { color: muted }]}>
                  No options available
                </Text>
              </View>
            )}
            style={{ maxHeight: 380 }}
          />
        </View>
      </View>
    </Modal>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: bg }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 14) + 8,
            paddingBottom: Math.max(insets.bottom, 14) + 16,
            paddingHorizontal: horizontalPadding,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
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

          <Text style={[styles.heading, { color: text }]}>
            Create your account
          </Text>
          <Text style={[styles.subheading, { color: muted }]}>
            Join your community today
          </Text>

          <FormField
            label="Full Name"
            icon="user"
            required
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (nameErr) setNameErr("");
            }}
            placeholder="Your full name"
            autoCapitalize="words"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
            error={nameErr}
            fieldBg={fieldBg}
            borderCol={borderCol}
            textColor={text}
            iconColor={iconColor}
            tint={tint}
          />

          <FormField
            label="Email Address"
            icon="mail"
            required
            ref={emailRef}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (emailErr) setEmailErr("");
            }}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            returnKeyType="next"
            onSubmitEditing={() => setShowCommunityModal(true)}
            error={emailErr}
            fieldBg={fieldBg}
            borderCol={borderCol}
            textColor={text}
            iconColor={iconColor}
            tint={tint}
          />

          <DropdownField
            label="Community"
            icon="map-pin"
            requiredField
            value={selectedCommunityName}
            placeholder={
              loadingCommunities
                ? "Loading…"
                : communities.length === 0
                  ? "No communities available"
                  : "Select your community"
            }
            onPress={() => {
              setShowCommunityModal(true);
              if (communityErr) setCommunityErr("");
            }}
            loading={loadingCommunities}
            disabled={communities.length === 0}
            error={communityErr}
          />

          {selectedCommunity ? (
            <DropdownField
              label="Block"
              icon="home"
              value={selectedBlockName}
              placeholder={
                loadingBlocks
                  ? "Loading…"
                  : blocks.length === 0
                    ? "No blocks available"
                    : "Select your block (optional)"
              }
              onPress={() => setShowBlockModal(true)}
              loading={loadingBlocks}
              disabled={blocks.length === 0}
            />
          ) : null}

          {selectedBlock ? (
            <DropdownField
              label="Unit"
              icon="grid"
              value={selectedUnitName}
              placeholder={
                loadingUnits
                  ? "Loading…"
                  : units.length === 0
                    ? "No units available"
                    : "Select your unit (optional)"
              }
              onPress={() => setShowUnitModal(true)}
              loading={loadingUnits}
              disabled={units.length === 0}
            />
          ) : null}

          <FormField
            label="Password"
            icon="lock"
            required
            ref={passwordRef}
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              if (passwordErr) setPasswordErr("");
            }}
            placeholder="Min. 8 characters"
            secureTextEntry={!showPw}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            returnKeyType="done"
            onSubmitEditing={submit}
            rightIcon={showPw ? "eye-off" : "eye"}
            onRightIconPress={() => setShowPw((s) => !s)}
            error={passwordErr}
            fieldBg={fieldBg}
            borderCol={borderCol}
            textColor={text}
            iconColor={iconColor}
            tint={tint}
          />

          <LoadingButton
            label="Create Account"
            loadingLabel="Creating account…"
            loading={loading}
            icon="user-plus"
            bgColor={tint}
            textColor={btnTextColor}
            fullWidth
            onPress={submit}
            style={{ marginTop: 4, marginBottom: 12 }}
          />

          <View style={styles.dividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: borderCol }]} />
            <Text style={[styles.dividerText, { color: muted }]}>OR</Text>
            <View style={[styles.dividerLine, { backgroundColor: borderCol }]} />
          </View>

          <GoogleSignin />

          <Pressable
            onPress={() => router.replace("/auth/login")}
            hitSlop={10}
            style={[
              styles.foot,
              {
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
                paddingVertical: 8,
              },
            ]}
          >
            <Text style={[styles.footText, { color: muted }]}>
              Already have an account?
            </Text>
            <Text style={[styles.link, { color: tintText }]}>Sign in</Text>
          </Pressable>
        </View>
      </ScrollView>

      <SelectModal
        visible={showCommunityModal}
        title="Select Community"
        data={communities}
        onClose={() => setShowCommunityModal(false)}
        onSelect={(item) => handleCommunityChange(item.id, item.name)}
      />

      <SelectModal
        visible={showBlockModal}
        title="Select Block"
        data={blocks}
        onClose={() => setShowBlockModal(false)}
        onSelect={(item) => {
          setSelectedBlock(item.id);
          setSelectedBlockName(item.name);
          setShowBlockModal(false);
          fetchUnits(item.id);
        }}
      />

      <SelectModal
        visible={showUnitModal}
        title="Select Unit"
        data={units}
        onClose={() => setShowUnitModal(false)}
        labelField="number"
        onSelect={(item) => {
          setSelectedUnit(item.id);
          setSelectedUnitName(item.number);
          setShowUnitModal(false);
        }}
      />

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
  scrollContent: {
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
  heading: { fontSize: 21, fontWeight: "800", letterSpacing: -0.5 },
  subheading: { fontSize: 13.5, marginTop: 3, marginBottom: 18 },
  fieldGroup: { marginBottom: 14 },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 6,
    letterSpacing: 0.15,
  },
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  dropdownText: { flex: 1, minWidth: 0, fontSize: 15 },
  errRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 5 },
  errText: { color: "#EF4444", fontSize: 12, flex: 1 },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 11, fontWeight: "600", letterSpacing: 0.6 },
  foot: { marginTop: 16, alignItems: "center" },
  footText: { fontSize: 14 },
  link: { fontWeight: "600" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(2,6,23,0.55)",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  modalContainer: {
    width: "100%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    maxHeight: "75%",
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(148,163,184,0.35)",
    alignSelf: "center",
    marginTop: 10,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    gap: 12,
  },
  modalTitle: { flex: 1, minWidth: 0, fontSize: 17, fontWeight: "700" },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  modalItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    gap: 10,
  },
  modalItemText: { flex: 1, minWidth: 0, fontSize: 15, fontWeight: "500" },
  modalEmpty: { padding: 32, alignItems: "center" },
  modalEmptyText: { fontSize: 14 },
});
