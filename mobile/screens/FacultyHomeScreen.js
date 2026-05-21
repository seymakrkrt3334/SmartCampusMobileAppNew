import React, { useEffect, useState } from "react";
import { ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as SecureStore from "expo-secure-store";
import { useFocusEffect } from "@react-navigation/native";
import RoleHomeBanner, {
  ROLE_HOME_THEMES,
  applyRoleHeaderOptions,
} from "../components/RoleHomeBanner";
import CAMPUS_COLORS from "../constants/campusColors";
import CAMPUS_IMAGES from "../constants/campusImages";
import { getAuthMe } from "../services/campusApi";
import { navigateFromRoot, resetToLoginRoute } from "../navigation/rootNavigation";

const FACULTY_THEME = ROLE_HOME_THEMES.FACULTY;

const TILES = [
  {
    key: "plan",
    title: "Telafi & Etkinlik",
    subtitle: "Boş sınıf bul, öğrenci duyurusu hazırla",
    icon: "calendar-plus",
    route: "FacultyPlan",
    color: CAMPUS_COLORS.accentBurgundy,
  },
  {
    key: "campus",
    title: "Kampüs hub",
    subtitle: "Duyuru, etkinlik, derslik durumu",
    icon: "school-outline",
    route: "__studentCampusHome",
    color: CAMPUS_COLORS.primaryDark,
  },
  {
    key: "schedule",
    title: "Ders programı",
    subtitle: "Atandığınız sınıfların programını düzenleyin",
    icon: "calendar-month",
    route: "FacultyScheduleEditor",
    color: CAMPUS_COLORS.primary,
  },
  {
    key: "rooms",
    title: "Derslikler",
    subtitle: "Anlık doluluk ve etkinlik durumu",
    icon: "door",
    route: "CampusClassrooms",
    color: CAMPUS_COLORS.accentTurquoise,
  },
  {
    key: "notifications",
    title: "Bildirimler",
    subtitle: "Mesaj ve ek ders bildirimleri",
    icon: "bell-outline",
    route: "Notifications",
    color: CAMPUS_COLORS.primaryDark,
  },
  {
    key: "feedback",
    title: "Geri bildirim",
    subtitle: "Mesaj gönder",
    icon: "message-reply-text",
    route: "Feedback",
    color: CAMPUS_COLORS.accentBurgundy,
  },
];

export default function FacultyHomeScreen({ navigation }) {
  const [userName, setUserName] = useState("");

  const handleLogout = async () => {
    await SecureStore.deleteItemAsync("accessToken");
    await SecureStore.deleteItemAsync("userRole");
    resetToLoginRoute();
  };

  useEffect(() => {
    applyRoleHeaderOptions(navigation, FACULTY_THEME);
    navigation.setOptions({
      headerRight: () => (
        <Pressable style={styles.headerBtn} onPress={handleLogout}>
          <Text style={[styles.headerBtnText, { color: FACULTY_THEME.accentDark }]}>Çıkış</Text>
        </Pressable>
      ),
    });
  }, [navigation]);

  useFocusEffect(
    React.useCallback(() => {
      getAuthMe()
        .then((u) => setUserName(u?.name || ""))
        .catch(() => setUserName(""));
    }, [])
  );

  return (
    <ScrollView style={[styles.screen, { backgroundColor: FACULTY_THEME.screenBg }]} contentContainerStyle={styles.content}>
      <RoleHomeBanner theme={FACULTY_THEME} userName={userName} />
      <ImageBackground source={{ uri: CAMPUS_IMAGES.facultyHero }} style={styles.hero} imageStyle={styles.heroImg}>
        <View style={[styles.heroOverlay, { backgroundColor: FACULTY_THEME.heroOverlay }]}>
          <Text style={styles.headline}>{FACULTY_THEME.headline}</Text>
          <Text style={styles.sub}>{FACULTY_THEME.subline}</Text>
          <Text style={styles.heroUni}>Hasan Kalyoncu Üniversitesi</Text>
        </View>
      </ImageBackground>

      <View style={styles.grid}>
        {TILES.map((item) => (
          <Pressable
            key={item.key}
            style={({ pressed }) => [styles.tile, pressed && { opacity: 0.92 }]}
            onPress={() => {
              if (item.route === "__studentCampusHome") {
                navigation.navigate("StudentMain", {
                  screen: "HomeTab",
                  params: { screen: "CampusHome" },
                });
                return;
              }
              if (item.route === "CampusClassrooms") {
                navigateFromRoot("CampusClassrooms");
                return;
              }
              navigation.navigate(item.route);
            }}
          >
            <View style={[styles.iconWrap, { backgroundColor: item.color }]}>
              <MaterialCommunityIcons name={item.icon} size={30} color="#fff" />
            </View>
            <Text style={styles.tileTitle}>{item.title}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  content: { padding: 20, paddingBottom: 32 },
  hero: {
    minHeight: 132,
    borderRadius: 18,
    marginBottom: 18,
    overflow: "hidden",
  },
  heroImg: { borderRadius: 18 },
  heroOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 18,
    backgroundColor: "rgba(15,23,42,0.42)",
  },
  headline: { fontSize: 24, fontWeight: "800", color: "#fff" },
  sub: { marginTop: 6, color: "#DDE8FF", fontSize: 14, lineHeight: 20 },
  grid: { gap: 14 },
  heroUni: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255,255,255,0.85)",
  },
  tile: {
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(13, 148, 136, 0.2)",
    elevation: 2,
  },
  iconWrap: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  tileTitle: { fontSize: 17, fontWeight: "700", color: CAMPUS_COLORS.text },
  tileSub: { marginTop: 4, fontSize: 13, color: CAMPUS_COLORS.subtext },
  headerBtn: { marginRight: 12, paddingVertical: 6 },
  headerBtnText: { color: CAMPUS_COLORS.primaryDark, fontWeight: "600", fontSize: 14 },
});
