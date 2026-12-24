import { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
  Text as SvgText,
} from "react-native-svg";

const SPLASH_BG = "#FFFFFF";
const LOGO_DARK_BLUE = "#182B6B";
const LOGO_MID_BLUE = "#1E56A0";
const LOGO_LIGHT_BLUE = "#169CF2";

export default function BrandedSplash() {
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 420,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        tension: 55,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, scale]);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" backgroundColor={SPLASH_BG} />
      <Animated.View
        style={[
          styles.centerLockup,
          {
            opacity,
            transform: [{ scale }],
          },
        ]}
      >
        <Image
          source={require("@/assets/images/splash-icon.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        <Svg height={56} width={200} viewBox="0 0 200 56">
          <Defs>
            <SvgLinearGradient
              id="cgateTextGradient"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
            >
              <Stop offset="0%" stopColor={LOGO_DARK_BLUE} />
              <Stop offset="50%" stopColor={LOGO_MID_BLUE} />
              <Stop offset="100%" stopColor={LOGO_LIGHT_BLUE} />
            </SvgLinearGradient>
          </Defs>
          <SvgText
            fill="url(#cgateTextGradient)"
            fontSize="44"
            fontWeight="900"
            letterSpacing="-1"
            x="100"
            y="42"
            textAnchor="middle"
          >
            CGate
          </SvgText>
        </Svg>

        <Text style={styles.subtitle}>Smart Community Living</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SPLASH_BG,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  centerLockup: {
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: 140,
    height: 140,
    marginBottom: 14,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 15,
    fontWeight: "600",
    color: LOGO_DARK_BLUE,
    letterSpacing: 0.3,
    textAlign: "center",
  },
});
