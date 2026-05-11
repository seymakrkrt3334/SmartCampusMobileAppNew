import React from "react";
import { Image, StyleSheet, View } from "react-native";

const LOGO = require("../assets/hku-logo.png");

/** Resmi HKÜ logosu (assets/hku-logo.png). */
export default function HkuLogoBadge({ size = 52 }) {
  return (
    <View style={[styles.wrap, { width: size, height: size, borderRadius: size * 0.15 }]}>
      <Image source={LOGO} style={styles.img} resizeMode="contain" accessibilityLabel="HKÜ logo" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
  },
  img: { width: "88%", height: "88%" },
});
