import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import CAMPUS_COLORS from "../constants/campusColors";

const AnimatedLinearGradient = Animated.createAnimatedComponent(LinearGradient);

/**
 * Açık ekranlar için animasyonlu arka plan: nefes alan gradyan katmanı, yavaş dönen / süzülen
 * yumuşak şekiller ve hafif parıltı bandı. pointerEvents kapalı.
 */
export default function CampusDecorBackground() {
  const breath = useRef(new Animated.Value(0)).current;
  const driftA = useRef(new Animated.Value(0)).current;
  const driftB = useRef(new Animated.Value(0)).current;
  const driftC = useRef(new Animated.Value(0)).current;
  const driftD = useRef(new Animated.Value(0)).current;
  const shimmer = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop01 = (anim, duration, delay = 0) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );

    const breathAnim = loop01(breath, 5200, 0);
    const a = loop01(driftA, 6400, 0);
    const b = loop01(driftB, 8200, 300);
    const c = loop01(driftC, 7600, 600);
    const d = loop01(driftD, 9000, 200);
    const shimmerAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 14000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );
    const spinAnim = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 48000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    breathAnim.start();
    a.start();
    b.start();
    c.start();
    d.start();
    shimmerAnim.start();
    spinAnim.start();

    return () => {
      breathAnim.stop();
      a.stop();
      b.stop();
      c.stop();
      d.stop();
      shimmerAnim.stop();
      spinAnim.stop();
    };
  }, [breath, driftA, driftB, driftC, driftD, shimmer, spin]);

  const overlayOpacity = breath.interpolate({ inputRange: [0, 1], outputRange: [0.22, 0.42] });

  const t1x = driftA.interpolate({ inputRange: [0, 1], outputRange: [0, 28] });
  const t1y = driftA.interpolate({ inputRange: [0, 1], outputRange: [0, 18] });
  const t2x = driftB.interpolate({ inputRange: [0, 1], outputRange: [0, -22] });
  const t2y = driftB.interpolate({ inputRange: [0, 1], outputRange: [0, 26] });
  const t3x = driftC.interpolate({ inputRange: [0, 1], outputRange: [0, -16] });
  const t3y = driftC.interpolate({ inputRange: [0, 1], outputRange: [0, -20] });
  const s4 = driftD.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.08] });
  const shimmerX = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [-140, 140],
  });
  const rotateSlow = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={[CAMPUS_COLORS.background, "#FDF4FF", CAMPUS_COLORS.backgroundDeep]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <AnimatedLinearGradient
        colors={["rgba(147, 197, 253, 0.35)", "rgba(251, 207, 232, 0.25)", "rgba(196, 181, 253, 0.3)"]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={[StyleSheet.absoluteFill, { opacity: overlayOpacity }]}
      />

      <Animated.View
        style={[
          styles.blob,
          {
            width: 240,
            height: 240,
            borderRadius: 120,
            backgroundColor: CAMPUS_COLORS.decorBlob1,
            top: "4%",
            left: "-14%",
            transform: [{ translateX: t1x }, { translateY: t1y }, { rotate: rotateSlow }],
          },
        ]}
      />

      <Animated.View
        style={[
          styles.blob,
          {
            width: 200,
            height: 200,
            borderRadius: 100,
            backgroundColor: CAMPUS_COLORS.decorBlob2,
            bottom: "10%",
            right: "-10%",
            transform: [{ translateX: t2x }, { translateY: t2y }, { scale: s4 }],
          },
        ]}
      />

      <Animated.View
        style={[
          styles.blob,
          {
            width: 280,
            height: 170,
            borderRadius: 85,
            backgroundColor: CAMPUS_COLORS.decorBlob3,
            top: "38%",
            right: "-20%",
            transform: [{ translateX: t3x }, { translateY: t3y }],
          },
        ]}
      />

      <Animated.View
        style={[
          styles.blob,
          {
            width: 140,
            height: 140,
            borderRadius: 70,
            backgroundColor: "rgba(52, 211, 153, 0.14)",
            bottom: "28%",
            left: "-6%",
            transform: [{ translateX: t2x }, { rotate: rotateSlow }],
          },
        ]}
      />

      <Animated.View
        pointerEvents="none"
        style={[
          styles.shimmer,
          {
            transform: [{ translateX: shimmerX }, { rotate: "-22deg" }],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  blob: {
    position: "absolute",
  },
  shimmer: {
    position: "absolute",
    top: "18%",
    left: "0%",
    width: "160%",
    height: 120,
    marginLeft: "-30%",
    backgroundColor: "rgba(255,255,255,0.14)",
  },
});
