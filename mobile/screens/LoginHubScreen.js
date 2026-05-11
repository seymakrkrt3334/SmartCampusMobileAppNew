import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import HkuObsHeader from "../components/HkuObsHeader";
import CampusDecorBackground from "../components/CampusDecorBackground";
import CAMPUS_COLORS from "../constants/campusColors";
import { LOGIN_LANG } from "../constants/loginLocales";

export default function LoginHubScreen({ navigation }) {
  const [lang, setLang] = useState("tr");
  const L = LOGIN_LANG[lang] || LOGIN_LANG.tr;

  return (
    <View style={styles.root}>
      <CampusDecorBackground />
      <SafeAreaView style={styles.topSafe} edges={["top"]}>
        <HkuObsHeader rightLabel={L.hubRight} universityName={L.headerUniv} />
      </SafeAreaView>
      <SafeAreaView style={styles.safe} edges={["bottom"]}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable style={styles.langWrap} onPress={() => setLang((x) => (x === "tr" ? "en" : "tr"))}>
            <Text style={styles.langText}>{L.langSwitch}</Text>
          </Pressable>

          <View style={styles.box}>
            <View style={styles.boxHead}>
              <Text style={styles.boxHeadText}>{L.hubHead}</Text>
            </View>
            <Pressable
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              onPress={() => navigation.navigate("StudentLogin", { mode: "student", lang })}
            >
              <Text style={styles.rowText}>{L.hubStudent}</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.row, styles.rowLast, pressed && styles.rowPressed]}
              onPress={() => navigation.navigate("StaffLogin", { mode: "staff", lang })}
            >
              <Text style={styles.rowText}>{L.hubStaff}</Text>
            </Pressable>
          </View>

          <Text style={styles.adminHint}>{L.hubAdminHint}</Text>
        </ScrollView>
      </SafeAreaView>
      <View style={styles.footer} />
    </View>
  );
}

const ACCENT = CAMPUS_COLORS.primary;
const ACCENT_SOFT = CAMPUS_COLORS.primarySoft;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  topSafe: { backgroundColor: "transparent" },
  safe: { flex: 1, backgroundColor: "transparent" },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    flexGrow: 1,
    justifyContent: "center",
  },
  langWrap: { alignSelf: "flex-end", marginBottom: 12, paddingVertical: 4 },
  langText: { color: ACCENT, fontWeight: "700", fontSize: 14 },
  box: {
    borderRadius: 4,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#cfd8e3",
    backgroundColor: "#fff",
    alignSelf: "center",
    width: "100%",
    maxWidth: 400,
  },
  boxHead: {
    backgroundColor: ACCENT,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  boxHeadText: { color: "#fff", fontWeight: "800", fontSize: 15, textAlign: "center" },
  row: {
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#cfd8e3",
    backgroundColor: "#fff",
  },
  rowLast: { borderBottomWidth: 0 },
  rowPressed: { backgroundColor: "#f5f7fa" },
  rowText: { fontSize: 16, fontWeight: "700", color: CAMPUS_COLORS.primaryDark, textAlign: "center" },
  adminHint: { marginTop: 20, color: CAMPUS_COLORS.subtext, fontSize: 12, textAlign: "center", lineHeight: 18 },
  footer: { height: 10, backgroundColor: ACCENT_SOFT },
});
