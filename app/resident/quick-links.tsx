// @ts-nocheck
import { ScrollView, Text, View, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useResponsive } from "@/hooks/useResponsive";
import { useAppContext } from "@/contexts/AppContext";
import ScreenHeader from "@/components/ScreenHeader";

const SECTIONS = [
  {
    title: "Visitors",
    icon: "users",
    color: "#06B6D4",
    featureKey: "VISITOR_MANAGEMENT",
    items: [
      {
        key: "invite",
        featureKey: "VISITOR_MANAGEMENT",
        title: "Invite Guest",
        subtitle: "Send invitations",
        icon: "user-plus",
        href: "/resident/visitors?visitorType=GUEST",
      },
      {
        key: "transport",
        featureKey: "VISITOR_MANAGEMENT",
        title: "Cab / Auto",
        subtitle: "Approve entry",
        icon: "truck",
        href: "/resident/visitors?visitorType=CAB_AUTO",
      },
      {
        key: "delivery",
        featureKey: "DELIVERY_MANAGEMENT",
        title: "Delivery",
        subtitle: "Manage deliveries",
        icon: "package",
        href: "/resident/visitors/delivery",
      },
      {
        key: "passes",
        featureKey: "VISITOR_MANAGEMENT",
        title: "My Passes",
        subtitle: "View visitor passes",
        icon: "credit-card",
        href: "/resident/visitors/passes",
      },
      {
        key: "kids",
        featureKey: "KIDS_CHECKOUT",
        title: "Kids Exit",
        subtitle: "Child permissions",
        icon: "shield",
        href: "/resident/visitors/kids-exit",
      },
      {
        key: "overstay",
        featureKey: "OVERSTAY_ALERT",
        title: "Overstay Alerts",
        subtitle: "Visitor overstays",
        icon: "clock",
        href: "/resident/overstay",
      },
    ],
  },
  {
    title: "Security",
    icon: "shield",
    color: "#EF4444",
    featureKey: null,
    items: [
      {
        key: "call",
        featureKey: null,
        title: "Call Security",
        subtitle: "Intercom & gate",
        icon: "phone-call",
        href: "/resident/security/call",
      },
      {
        key: "msg",
        featureKey: "E_INTERCOM",
        title: "Message",
        subtitle: "Send message",
        icon: "message-circle",
        href: "/resident/security/message",
      },
      {
        key: "guard",
        featureKey: null,
        title: "Guard Info",
        subtitle: "Guard details",
        icon: "user-check",
        href: "/resident/security/guard",
      },
    ],
  },
  {
    title: "Community",
    icon: "home",
    color: "#8B5CF6",
    featureKey: null,
    items: [
      {
        key: "maint",
        featureKey: "HELPDESK",
        title: "Maintenance",
        subtitle: "Repair requests",
        icon: "tool",
        href: "/resident/maintenance",
      },
      {
        key: "meter",
        featureKey: "UTILITY_PAYMENT",
        title: "Meter Reading",
        subtitle: "Reading & bills",
        icon: "activity",
        href: "/resident/community/meter",
      },
      {
        key: "emergency",
        featureKey: null,
        title: "Emergency SOS",
        subtitle: "Alerts & contacts",
        icon: "phone",
        href: "/resident/community/emergency",
      },
      {
        key: "bookings",
        featureKey: "AMENITY_BOOKING",
        title: "Bookings",
        subtitle: "Book facilities",
        icon: "calendar",
        href: "/resident/bookings",
      },
      {
        key: "payments",
        featureKey: "UTILITY_PAYMENT",
        title: "Pay Bills",
        subtitle: "Utility payments",
        icon: "credit-card",
        href: "/resident/payments",
      },
      {
        key: "directory",
        featureKey: "DIRECTORY",
        title: "Directory",
        subtitle: "Browse residents",
        icon: "book",
        href: "/resident/directory",
      },
      {
        key: "documents",
        featureKey: "DOCUMENTS_UPLOADING",
        title: "Documents",
        subtitle: "Policies & forms",
        icon: "file-text",
        href: "/resident/documents",
      },
      {
        key: "vehicles",
        featureKey: "VEHICLE_MANAGEMENT",
        title: "My Vehicles",
        subtitle: "Register & track",
        icon: "truck",
        href: "/resident/vehicles",
      },
      {
        key: "parking",
        featureKey: "RENT_A_PARKING",
        title: "Rent Parking",
        subtitle: "Book a spot",
        icon: "map-pin",
        href: "/resident/parking",
      },
      {
        key: "home-planner",
        featureKey: "HOME_PLANNER",
        title: "Home Planner",
        subtitle: "Tasks & upkeep",
        icon: "check-circle",
        href: "/resident/home-planner",
      },
    ],
  },
  {
    title: "Engagement",
    icon: "layers",
    color: "#10B981",
    featureKey: null,
    items: [
      {
        key: "announcements",
        featureKey: "COMMUNICATION",
        title: "Announcements",
        subtitle: "Community updates",
        icon: "bell",
        href: "/resident/announcements",
      },
      {
        key: "notice-board",
        featureKey: "NOTICE_BOARD",
        title: "Notice Board",
        subtitle: "Community notices",
        icon: "clipboard",
        href: "/resident/notice-board",
      },
      {
        key: "surveys",
        featureKey: "SURVEYS",
        title: "Surveys",
        subtitle: "Share feedback",
        icon: "bar-chart-2",
        href: "/resident/surveys",
      },
      {
        key: "polls",
        featureKey: "ELECTION_POLLS",
        title: "Election Polls",
        subtitle: "Community voting",
        icon: "check-square",
        href: "/resident/election-polls",
      },
      {
        key: "meetings",
        featureKey: "MEETING_ALIGNMENT",
        title: "Meetings",
        subtitle: "Community meets",
        icon: "video",
        href: "/resident/meetings",
      },
    ],
  },
  {
    title: "Help",
    icon: "help-circle",
    color: "#10B981",
    featureKey: null,
    items: [
      {
        key: "help",
        featureKey: null,
        title: "Support",
        subtitle: "Get assistance",
        icon: "help-circle",
        href: "/resident/help",
      },
      {
        key: "faq",
        featureKey: null,
        title: "FAQ",
        subtitle: "Common questions",
        icon: "list",
        href: "/resident/help/faq",
      },
      {
        key: "contact",
        featureKey: null,
        title: "Contact Us",
        subtitle: "Reach out to us",
        icon: "mail",
        href: "/resident/help/contact",
      },
    ],
  },
];

export default function QuickLinks() {
  const insets = useSafeAreaInsets();
  const { bg, cardBg, text, muted, borderCol, cardShadow } = useThemeColors();
  const {
    horizontalPadding,
    contentMaxWidth,
    actionColumns,
    getGridItemWidth,
  } = useResponsive();
  const { enabledFeatures } = useAppContext();

  const visibleSections = SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) => !item.featureKey || enabledFeatures.includes(item.featureKey),
    ),
  })).filter(
    (section) =>
      (!section.featureKey || enabledFeatures.includes(section.featureKey)) &&
      section.items.length > 0,
  );

  const itemWidth = getGridItemWidth(actionColumns, 10);

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <ScreenHeader title="All Services" subtitle="Browse community features" />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: horizontalPadding,
          paddingTop: 16,
          paddingBottom: Math.max(insets.bottom, 16) + 20,
          alignItems: "center",
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: "100%", maxWidth: contentMaxWidth, gap: 20 }}>
          {visibleSections.map((section) => (
            <View key={section.title} style={{ gap: 10 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 8,
                    backgroundColor: section.color + "1E",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Feather name={section.icon} size={13} color={section.color} />
                </View>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: section.color,
                    textTransform: "uppercase",
                    letterSpacing: 0.7,
                  }}
                >
                  {section.title}
                </Text>
              </View>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {section.items.map((item) => (
                  <Pressable
                    key={item.key}
                    onPress={() => router.push(item.href)}
                    style={({ pressed }) => [
                      cardShadow,
                      {
                        width: itemWidth,
                        backgroundColor: cardBg,
                        borderRadius: 18,
                        borderWidth: 1,
                        borderColor: borderCol,
                        padding: 14,
                        gap: 10,
                        opacity: pressed ? 0.82 : 1,
                      },
                    ]}
                  >
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 12,
                        backgroundColor: section.color + "1A",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Feather
                        name={item.icon}
                        size={18}
                        color={section.color}
                      />
                    </View>
                    <View>
                      <Text
                        style={{
                          fontSize: 14.5,
                          fontWeight: "700",
                          color: text,
                        }}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {item.title}
                      </Text>
                      <Text
                        style={{ fontSize: 11.5, color: muted, marginTop: 2 }}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {item.subtitle}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
