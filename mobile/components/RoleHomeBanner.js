import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

/** Ana sayfa rol temaları — akademisyen / yönetici / öğrenci bir bakışta ayrılsın */
export const ROLE_HOME_THEMES = {
  FACULTY: {
    role: "FACULTY",
    badge: "AKADEMİSYEN PANELİ",
    headline: "Öğretim üyesi alanı",
    subline: "Ders programı, derslikler ve öğrenci mesajları",
    icon: "account-tie",
    accent: "#0D9488",
    accentDark: "#0F766E",
    accentSoft: "rgba(13, 148, 136, 0.16)",
    screenBg: "#ECFDF5",
    heroOverlay: "rgba(15, 118, 110, 0.78)",
    headerBg: "#CCFBF1",
    headerTitle: "Akademisyen",
  },
  ADMIN: {
    role: "ADMIN",
    badge: "YÖNETİCİ PANELİ",
    headline: "Kampüs yönetimi",
    subline: "Duyuru, program, sınıflar ve günlük görevler",
    icon: "shield-crown",
    accent: "#B45309",
    accentDark: "#92400E",
    accentSoft: "rgba(180, 83, 9, 0.18)",
    screenBg: "#FFFBEB",
    heroOverlay: "rgba(146, 64, 14, 0.8)",
    headerBg: "#FEF3C7",
    headerTitle: "Yönetim",
  },
  STUDENT: {
    role: "STUDENT",
    badge: "ÖĞRENCİ PANELİ",
    headline: "Campus Hub",
    subline: "Derslerin, duyurular ve kampüs hizmetleri",
    icon: "school",
    accent: "#2563EB",
    accentDark: "#1D4ED8",
    accentSoft: "rgba(37, 99, 235, 0.14)",
    screenBg: "#EEF2FF",
    heroOverlay: "rgba(30, 64, 175, 0.72)",
    headerBg: "#DBEAFE",
    headerTitle: "Öğrenci",
  },
};

export function getRoleHomeTheme(role) {
  if (role === "ADMIN") return ROLE_HOME_THEMES.ADMIN;
  if (role === "FACULTY") return ROLE_HOME_THEMES.FACULTY;
  return ROLE_HOME_THEMES.STUDENT;
}

export function applyRoleHeaderOptions(navigation, theme) {
  navigation.setOptions({
    title: theme.headerTitle,
    headerStyle: {
      backgroundColor: theme.headerBg,
      borderBottomColor: theme.accentSoft,
      borderBottomWidth: 1,
      shadowColor: "transparent",
      elevation: 0,
    },
    headerTintColor: theme.accentDark,
    headerTitleStyle: {
      fontWeight: "800",
      color: theme.accentDark,
      fontSize: 17,
    },
  });
}

export default function RoleHomeBanner({ theme, userName }) {
  if (!theme) return null;
  return (
    <View style={[styles.wrap, { backgroundColor: theme.accentSoft, borderColor: theme.accent }]}>
      <View style={[styles.iconCircle, { backgroundColor: theme.accent }]}>
        <MaterialCommunityIcons name={theme.icon} size={22} color="#fff" />
      </View>
      <View style={styles.textCol}>
        <Text style={[styles.badge, { color: theme.accentDark }]}>{theme.badge}</Text>
        {userName ? (
          <Text style={styles.userName} numberOfLines={1}>
            {userName}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    marginBottom: 14,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  textCol: { flex: 1 },
  badge: {
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  userName: {
    marginTop: 2,
    fontSize: 14,
    fontWeight: "600",
    color: "#334155",
  },
});
