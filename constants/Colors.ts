/**
 * GateZen / CGate color system — clean, understated neutral surfaces
 * paired with CGate's signature ocean-teal accent (#0A7EA4).
 */

const tintColorLight = "#0A7EA4";
const tintColorDark = "#0E8FB8";

export const Colors = {
  light: {
    text: "#0F172A",
    textSecondary: "#334155",
    muted: "#64748B",
    background: "#F6F7F9",
    surface: "#FFFFFF",
    surfaceElevated: "#FFFFFF",
    fieldBg: "#F8FAFC",
    border: "rgba(15, 23, 42, 0.08)",
    borderStrong: "rgba(15, 23, 42, 0.14)",
    tint: tintColorLight,
    tintText: "#0A7EA4",
    tintSoft: "rgba(10, 126, 164, 0.10)",
    icon: "#64748B",
    tabIconDefault: "#64748B",
    tabIconSelected: tintColorLight,
    tabBarBg: "rgba(255, 255, 255, 0.96)",
    btnText: "#FFFFFF",
    success: "#10B981",
    warning: "#F59E0B",
    danger: "#EF4444",
    info: "#0A7EA4",
  },
  dark: {
    text: "#E6EDF3",
    textSecondary: "#B1BAC4",
    muted: "#8B949E",
    background: "#0D1117",
    surface: "#161B22",
    surfaceElevated: "#1C2128",
    fieldBg: "#0F141B",
    border: "rgba(240, 246, 252, 0.09)",
    borderStrong: "rgba(240, 246, 252, 0.16)",
    tint: tintColorDark,
    tintText: "#38BDF8",
    tintSoft: "rgba(56, 189, 248, 0.14)",
    icon: "#8B949E",
    tabIconDefault: "#8B949E",
    tabIconSelected: "#38BDF8",
    tabBarBg: "rgba(22, 27, 34, 0.96)",
    btnText: "#FFFFFF",
    success: "#34D399",
    warning: "#FBBF24",
    danger: "#F87171",
    info: "#38BDF8",
  },
};
