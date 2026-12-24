// @ts-nocheck
import Toast from "@/components/Toast";
import ResponsiveGrid from "@/components/ResponsiveGrid";
import { useAppContext } from "@/contexts/AppContext";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useResponsive } from "@/hooks/useResponsive";
import { useToast } from "@/hooks/useToast";
import { queryKeys } from "@/lib/queryKeys";
import { fetchResidentDashboard } from "@/lib/queries/resident";
import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const QUICK_LINKS = [
  {
    key: "payments",
    featureKey: "UTILITY_PAYMENT",
    title: "Payments",
    subtitle: "Pay your bills",
    icon: "credit-card",
    href: "/resident/payments",
    color: "#F59E0B",
  },
  {
    key: "maintenance",
    featureKey: "HELPDESK",
    title: "Maintenance",
    subtitle: "Repair & upkeep",
    icon: "tool",
    href: "/resident/maintenance",
    color: "#8B5CF6",
  },
  {
    key: "visitors",
    featureKey: "VISITOR_MANAGEMENT",
    title: "Visitors",
    subtitle: "Manage visitors",
    icon: "users",
    href: "/resident/visitors",
    color: "#06B6D4",
  },
  {
    key: "bookings",
    featureKey: "AMENITY_BOOKING",
    title: "Bookings",
    subtitle: "Amenities & events",
    icon: "calendar",
    href: "/resident/bookings",
    color: "#14B8A6",
  },
  {
    key: "documents",
    featureKey: "DOCUMENTS_UPLOADING",
    title: "Documents",
    subtitle: "Policies & forms",
    icon: "file-text",
    href: "/resident/documents",
    color: "#6366F1",
  },
  {
    key: "help",
    featureKey: null,
    title: "Help",
    subtitle: "Support & FAQs",
    icon: "help-circle",
    href: "/resident/help",
    color: "#10B981",
  },
  {
    key: "directory",
    featureKey: "DIRECTORY",
    title: "Directory",
    subtitle: "Browse residents",
    icon: "book",
    href: "/resident/directory",
    color: "#3B82F6",
  },
  {
    key: "notice-board",
    featureKey: "NOTICE_BOARD",
    title: "Notice Board",
    subtitle: "Community notices",
    icon: "clipboard",
    href: "/resident/notice-board",
    color: "#F97316",
  },
  {
    key: "surveys",
    featureKey: "SURVEYS",
    title: "Surveys",
    subtitle: "Share feedback",
    icon: "bar-chart-2",
    href: "/resident/surveys",
    color: "#10B981",
  },
  {
    key: "polls",
    featureKey: "ELECTION_POLLS",
    title: "Election Polls",
    subtitle: "Community votes",
    icon: "check-square",
    href: "/resident/election-polls",
    color: "#8B5CF6",
  },
  {
    key: "vehicles",
    featureKey: "VEHICLE_MANAGEMENT",
    title: "My Vehicles",
    subtitle: "Register & track",
    icon: "truck",
    href: "/resident/vehicles",
    color: "#0EA5E9",
  },
  {
    key: "parking",
    featureKey: "RENT_A_PARKING",
    title: "Rent Parking",
    subtitle: "Book a spot",
    icon: "map-pin",
    href: "/resident/parking",
    color: "#EC4899",
  },
  {
    key: "meetings",
    featureKey: "MEETING_ALIGNMENT",
    title: "Meetings",
    subtitle: "Community meets",
    icon: "video",
    href: "/resident/meetings",
    color: "#22C55E",
  },
  {
    key: "home-planner",
    featureKey: "HOME_PLANNER",
    title: "Home Planner",
    subtitle: "Tasks & upkeep",
    icon: "check-circle",
    href: "/resident/home-planner",
    color: "#F97316",
  },
];

export default function Dashboard() {
  const insets = useSafeAreaInsets();
  const {
    bg,
    surface,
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
  const {
    isCompact,
    horizontalPadding,
    contentMaxWidth,
    statColumns,
    actionColumns,
  } = useResponsive();

  const { toast, hideToast } = useToast();
  const { user, token, enabledFeatures } = useAppContext();

  const {
    data: dashboardData,
    isLoading: loading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: queryKeys.resident.dashboard(
      user?.id ?? "",
      user?.communityId ?? "",
    ),
    queryFn: () =>
      fetchResidentDashboard(token, user!.id, user!.communityId as string),
    enabled: !!user?.id && !!user?.communityId,
    staleTime: 2 * 60 * 1000,
  });

  const stats = {
    announcements: dashboardData?.announcementsCount ?? 0,
    maintenanceOpen:
      dashboardData?.maintenance?.filter(
        (t) => !["RESOLVED", "CANCELLED", "CLOSED"].includes(t.status),
      )?.length ?? 0,
    paymentsOverdue:
      dashboardData?.payments?.filter((p) => p.status === "OVERDUE")?.length ??
      0,
    upcomingBookings:
      dashboardData?.bookings?.filter((b) => new Date(b.startsAt) > new Date())
        ?.length ?? 0,
  };

  const STAT_CARDS = useMemo(
    () => [
      {
        key: "announcements",
        icon: "bell",
        featureKey: "COMMUNICATION",
        title: "Announcements",
        value: stats.announcements,
        color: "#3B82F6",
        href: "/resident/announcements",
      },
      {
        key: "tickets",
        icon: "tool",
        featureKey: "HELPDESK",
        title: "Open Tickets",
        value: stats.maintenanceOpen,
        color: "#8B5CF6",
        href: "/resident/maintenance",
      },
      {
        key: "payments",
        icon: "alert-circle",
        featureKey: "UTILITY_PAYMENT",
        title: "Overdue Bills",
        value: stats.paymentsOverdue,
        color: "#EF4444",
        href: "/resident/payments",
      },
      {
        key: "bookings",
        icon: "calendar",
        featureKey: "AMENITY_BOOKING",
        title: "Upcoming Bookings",
        value: stats.upcomingBookings,
        color: "#14B8A6",
        href: "/resident/bookings",
      },
    ],
    [stats],
  );

  const visibleStats = useMemo(
    () =>
      STAT_CARDS.filter(
        (s) => !s.featureKey || enabledFeatures.includes(s.featureKey),
      ),
    [STAT_CARDS, enabledFeatures],
  );

  const visibleQuickLinks = useMemo(
    () =>
      QUICK_LINKS.filter(
        (item) =>
          !item.featureKey || enabledFeatures.includes(item.featureKey),
      ),
    [enabledFeatures],
  );

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  };

  const initials = (user?.name || "R")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  const bottomClearance = Math.max(insets.bottom, 10) + 92;

  const canInvite =
    enabledFeatures.length === 0 ||
    enabledFeatures.includes("VISITOR_MANAGEMENT");
  const canIntercom =
    enabledFeatures.length === 0 || enabledFeatures.includes("E_INTERCOM");
  const canSOS =
    enabledFeatures.length === 0 || enabledFeatures.includes("SOS_ALERT");

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      {/* Clean Header */}
      <View
        style={{
          paddingTop: Math.max(insets.top, 14) + 4,
          paddingBottom: 14,
          paddingHorizontal: horizontalPadding,
          backgroundColor: surface,
          borderBottomWidth: 1,
          borderBottomColor: borderCol,
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: contentMaxWidth,
            alignSelf: "center",
            gap: 10,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <View
              style={{
                flex: 1,
                minWidth: 0,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 15,
                  backgroundColor: tintSoft,
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Text
                  style={{ fontSize: 16, fontWeight: "800", color: tintText }}
                >
                  {initials}
                </Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={{ fontSize: 12, color: muted, fontWeight: "500" }}
                  numberOfLines={1}
                >
                  {greeting()}
                </Text>
                <Text
                  style={{
                    fontSize: isCompact ? 17 : 19,
                    fontWeight: "800",
                    color: text,
                    marginTop: 1,
                    letterSpacing: -0.3,
                  }}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {user?.name || (loading ? "Loading…" : "Resident")}
                </Text>
              </View>
            </View>

            {canSOS && (
              <Pressable
                onPress={() => router.push("/resident/community/emergency")}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 5,
                  backgroundColor: "rgba(239,68,68,0.12)",
                  borderWidth: 1,
                  borderColor: "rgba(239,68,68,0.28)",
                  paddingHorizontal: 11,
                  paddingVertical: 8,
                  borderRadius: 12,
                  opacity: pressed ? 0.75 : 1,
                  flexShrink: 0,
                })}
              >
                <Feather name="alert-triangle" size={14} color="#EF4444" />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "800",
                    color: "#EF4444",
                  }}
                >
                  SOS
                </Text>
              </Pressable>
            )}
          </View>

          {user?.communityName ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                backgroundColor: tintSoft,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 10,
                alignSelf: "flex-start",
                maxWidth: "100%",
              }}
            >
              <Feather
                name="map-pin"
                size={12}
                color={tintText}
                style={{ flexShrink: 0 }}
              />
              <Text
                style={{
                  fontSize: 12,
                  color: tintText,
                  fontWeight: "600",
                  flexShrink: 1,
                }}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {user.communityName}
                {user.blockName ? ` · Block ${user.blockName}` : ""}
                {user.unitNumber ? ` · Unit ${user.unitNumber}` : ""}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !loading}
            onRefresh={refetch}
            tintColor={tintText}
          />
        }
        contentContainerStyle={{
          paddingHorizontal: horizontalPadding,
          paddingTop: 16,
          paddingBottom: bottomClearance,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: contentMaxWidth, gap: 20 }}>
          {/* Primary Action Shortcuts */}
          {(canInvite || canIntercom) && (
            <View style={{ flexDirection: "row", gap: 10 }}>
              {canInvite && (
                <Pressable
                  onPress={() => router.push("/resident/visitors")}
                  style={({ pressed }) => ({
                    flex: 1,
                    minWidth: 0,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 7,
                    backgroundColor: tint,
                    paddingVertical: 12,
                    paddingHorizontal: 12,
                    borderRadius: 14,
                    opacity: pressed ? 0.85 : 1,
                  })}
                >
                  <Feather name="user-plus" size={16} color={btnTextColor} />
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: "700",
                      color: btnTextColor,
                    }}
                    numberOfLines={1}
                  >
                    Invite Visitor
                  </Text>
                </Pressable>
              )}

              {canIntercom && (
                <Pressable
                  onPress={() => router.push("/resident/security/call")}
                  style={({ pressed }) => [
                    cardShadow,
                    {
                      flex: 1,
                      minWidth: 0,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 7,
                      backgroundColor: cardBg,
                      borderWidth: 1,
                      borderColor: borderCol,
                      paddingVertical: 12,
                      paddingHorizontal: 12,
                      borderRadius: 14,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Feather name="phone-call" size={16} color={tintText} />
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: "700",
                      color: text,
                    }}
                    numberOfLines={1}
                  >
                    Call Gate
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {/* Overview KPIs */}
          {visibleStats.length > 0 && (() => {
            const useFeaturedThreeLayout =
              visibleStats.length === 3 && statColumns === 2;
            const effectiveStatColumns =
              visibleStats.length < statColumns
                ? visibleStats.length
                : statColumns;

            const renderStatCard = (s, horizontal = false) => (
              <Pressable
                key={s.key}
                onPress={() => router.push(s.href)}
                style={({ pressed }) => [
                  cardShadow,
                  {
                    backgroundColor: cardBg,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: borderCol,
                    padding: isCompact ? 13 : 15,
                    opacity: pressed ? 0.82 : 1,
                    ...(horizontal
                      ? {
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 12,
                        }
                      : {}),
                  },
                ]}
              >
                {horizontal ? (
                  <>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                        flex: 1,
                        minWidth: 0,
                      }}
                    >
                      <View
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 11,
                          backgroundColor: s.color + "1A",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <Feather name={s.icon} size={17} color={s.color} />
                      </View>
                      <Text
                        style={{
                          fontSize: 13.5,
                          color: muted,
                          fontWeight: "600",
                          flexShrink: 1,
                        }}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {s.title}
                      </Text>
                    </View>
                    {loading ? (
                      <ActivityIndicator size="small" color={s.color} />
                    ) : (
                      <Text
                        style={{
                          fontSize: isCompact ? 22 : 25,
                          fontWeight: "800",
                          color: text,
                          letterSpacing: -0.5,
                        }}
                        numberOfLines={1}
                      >
                        {s.value}
                      </Text>
                    )}
                  </>
                ) : (
                  <>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: 10,
                        gap: 8,
                      }}
                    >
                      <View
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 11,
                          backgroundColor: s.color + "1A",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <Feather name={s.icon} size={17} color={s.color} />
                      </View>
                      {loading ? (
                        <ActivityIndicator size="small" color={s.color} />
                      ) : (
                        <Text
                          style={{
                            fontSize: isCompact ? 22 : 25,
                            fontWeight: "800",
                            color: text,
                            letterSpacing: -0.5,
                          }}
                          numberOfLines={1}
                        >
                          {s.value}
                        </Text>
                      )}
                    </View>
                    <Text
                      style={{
                        fontSize: 12.5,
                        color: muted,
                        fontWeight: "600",
                      }}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {s.title}
                    </Text>
                  </>
                )}
              </Pressable>
            );

            return (
              <View style={{ gap: 10 }}>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: muted,
                    letterSpacing: 0.7,
                    textTransform: "uppercase",
                  }}
                >
                  Overview
                </Text>
                {useFeaturedThreeLayout ? (
                  <View style={{ gap: 10 }}>
                    {renderStatCard(visibleStats[0], true)}
                    <ResponsiveGrid columns={2} gap={10}>
                      {visibleStats.slice(1).map((s) => renderStatCard(s, false))}
                    </ResponsiveGrid>
                  </View>
                ) : (
                  <ResponsiveGrid columns={effectiveStatColumns} gap={10}>
                    {visibleStats.map((s) =>
                      renderStatCard(s, visibleStats.length === 1),
                    )}
                  </ResponsiveGrid>
                )}
              </View>
            );
          })()}

          {/* Quick Access Grid */}
          <View style={{ gap: 10 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: muted,
                  letterSpacing: 0.7,
                  textTransform: "uppercase",
                  flex: 1,
                  minWidth: 0,
                }}
                numberOfLines={1}
              >
                Quick Access
              </Text>
              <Pressable
                onPress={() => router.push("/resident/quick-links")}
                style={({ pressed }) => ({
                  opacity: pressed ? 0.65 : 1,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 3,
                  flexShrink: 0,
                })}
              >
                <Text
                  style={{ fontSize: 13, fontWeight: "700", color: tintText }}
                >
                  All Services
                </Text>
                <Feather name="chevron-right" size={14} color={tintText} />
              </Pressable>
            </View>

            <ResponsiveGrid columns={actionColumns} gap={10}>
              {visibleQuickLinks.map((item) => (
                <Pressable
                  key={item.key}
                  onPress={() => router.push(item.href)}
                  style={({ pressed }) => [
                    cardShadow,
                    {
                      backgroundColor: cardBg,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: borderCol,
                      padding: isCompact ? 12 : 14,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      opacity: pressed ? 0.82 : 1,
                    },
                  ]}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 11,
                      backgroundColor: item.color + "18",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Feather name={item.icon} size={18} color={item.color} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: "700",
                        color: text,
                      }}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={{ fontSize: 11, color: muted, marginTop: 1 }}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {item.subtitle}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ResponsiveGrid>
          </View>
        </View>
      </ScrollView>

      <Toast {...toast} onHide={hideToast} />
    </View>
  );
}
