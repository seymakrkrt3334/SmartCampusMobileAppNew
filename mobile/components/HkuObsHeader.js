import React from "react";
import { StyleSheet, Text, View } from "react-native";
import HkuLogoBadge from "./HkuLogoBadge";
import CAMPUS_COLORS from "../constants/campusColors";

export default function HkuObsHeader({
  rightLabel = "Öğrenci Bilgi Sistemi",
  universityName = "Hasan Kalyoncu Üniversitesi",
}) {
  return (
    <View style={styles.bar}>
      <View style={styles.left}>
        <HkuLogoBadge size={40} />
        <Text style={styles.univ}>{universityName}</Text>
      </View>
      <Text style={styles.right}>{rightLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: CAMPUS_COLORS.primarySoft,
    borderBottomWidth: 1,
    borderBottomColor: CAMPUS_COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  left: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  univ: { color: CAMPUS_COLORS.text, fontWeight: "700", fontSize: 13, flexShrink: 1 },
  right: { color: CAMPUS_COLORS.subtext, fontSize: 12, fontWeight: "600", maxWidth: "42%" },
});
