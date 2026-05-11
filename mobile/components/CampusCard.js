import React from "react";
import { StyleSheet, View } from "react-native";
import CAMPUS_COLORS from "../constants/campusColors";

export default function CampusCard({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    shadowColor: "#1e3a5f",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
});
