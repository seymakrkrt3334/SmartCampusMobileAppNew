import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CAMPUS_COLORS from "../constants/campusColors";
import { goBackSmart } from "../navigation/stackHeaderOptions";

/**
 * İçerik üstünde "Geri" satırı. Stack geçmişi yoksa (sekme kökü) görünmez.
 * @param {boolean} [force] true ise canGoBack olmasa da gösterilir (onPress gerekir)
 */
export default function ScreenBackBar({ onPress, label = "Geri", force = false, style }) {
  const navigation = useNavigation();
  const canGoBack = navigation?.canGoBack?.() ?? false;

  if (!force && !canGoBack) return null;

  const handlePress = onPress || (() => goBackSmart(navigation));

  return (
    <View style={[styles.wrap, style]}>
      <Pressable
        onPress={handlePress}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={styles.btn}
      >
        <MaterialCommunityIcons name="arrow-left" size={22} color={CAMPUS_COLORS.primaryDark} />
        <Text style={styles.label}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingVertical: 6,
    paddingRight: 12,
  },
  label: {
    marginLeft: 4,
    fontSize: 16,
    fontWeight: "700",
    color: CAMPUS_COLORS.primaryDark,
  },
});
