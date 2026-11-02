// @ts-nocheck
import { useThemeColor } from "@/hooks/useThemeColor";
import { useAppContext } from "@/contexts/AppContext";
import { fetchResidentUnitInfo } from "@/lib/queries/resident";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

export default function DashboardScreen() {
  const bg = useThemeColor({}, "background");
  const text = useThemeColor({}, "text");
  const tint = useThemeColor({}, "tint");
  const { token } = useAppContext();

  const { data, isLoading } = useQuery({
    queryKey: ["resident-unit-info"],
    queryFn: () => fetchResidentUnitInfo(token),
    enabled: !!token,
    staleTime: 5 * 60 * 1000,
  });

  const slots = data?.slots;
  const unit = data?.unit;
  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      <View style={[styles.heroCard, { borderColor: `${tint}22` }]}>
        <Text style={[styles.kicker, { color: tint }]}>Resident overview</Text>
        <Text style={[styles.title, { color: text }]}>My Unit</Text>
        {isLoading ? (
          <ActivityIndicator color={tint} />
        ) : unit ? (
          <>
            <Text style={[styles.subtitle, { color: text }]}>
              Unit {unit.number}
            </Text>
            <Text style={[styles.subtitle, { color: text }]}>
              Occupancy {slots?.used ?? 0}/{slots?.total ?? 0}
            </Text>
            <Text style={[styles.subtitle, { color: text }]}>
              Remaining {slots?.remaining ?? 0}
            </Text>
          </>
        ) : (
          <Text style={[styles.subtitle, { color: text }]}>
            No unit info available yet.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  heroCard: {
    width: "100%",
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: 24,
    padding: 20,
    gap: 8,
  },
  kicker: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  title: { fontSize: 22, fontWeight: "700" },
  subtitle: { marginTop: 8, opacity: 0.7 },
});
