import React, { useEffect, useRef } from "react";
import { Alert, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import AiChatFab from "../components/AiChatFab";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as SecureStore from "expo-secure-store";
import { useFocusEffect } from "@react-navigation/native";
import CAMPUS_COLORS from "../constants/campusColors";
import CAMPUS_IMAGES from "../constants/campusImages";
import { getUnreadFeedbackCount } from "../services/campusApi";
import { resetToLoginRoute } from "../navigation/rootNavigation";

const TILES = [
  {
    key: "campus",
    title: "Kampüs modülü",
    subtitle: "Duyuru, etkinlik ve derslik durumu — tek akış",
    icon: "school",
    route: "__studentCampusHome",
    color: CAMPUS_COLORS.primary,
  },
  {
    key: "scheduleEditor",
    title: "Ders programı yönetimi",
    subtitle: "Tüm fakülte ve sınıflar için ekle, güncelle, sil",
    icon: "calendar-text-outline",
    route: "FacultyScheduleEditor",
    color: CAMPUS_COLORS.primaryDark,
  },
  {
    key: "feedback",
    title: "Geri bildirim",
    subtitle: "Mesaj gönder",
    icon: "message-text",
    route: "Feedback",
    color: CAMPUS_COLORS.accentBurgundy,
  },
];

export default function AdminDashboardScreen({ navigation }) {
  const lastUnreadAlertRef = useRef(0);
  const handleLogout = async () => {
    await SecureStore.deleteItemAsync("accessToken");
    await SecureStore.deleteItemAsync("userRole");
    resetToLoginRoute();
  };

  useEffect(() => {
    navigation.setOptions({
      title: "HKÜ Yönetim Paneli",
      headerRight: () => (
        <Pressable style={styles.headerBtn} onPress={handleLogout}>
          <Text style={styles.headerBtnText}>Logout</Text>
        </Pressable>
      ),
    });
  }, [navigation]);

  useFocusEffect(
    React.useCallback(() => {
      getUnreadFeedbackCount()
        .then((count) => {
          if (count > 0 && count !== lastUnreadAlertRef.current) {
            Alert.alert(
              "Yeni mesaj bildirimi",
              `Mesaj kutunuzda ${count} yeni mesaj var. Lütfen mesaj kutusunu kontrol edin.`
            );
            lastUnreadAlertRef.current = count;
          }
        })
        .catch(() => {});
    }, [])
  );

  return (
    <View style={{ flex: 1 }}>
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ImageBackground source={{ uri: CAMPUS_IMAGES.adminHero }} style={styles.hero} imageStyle={styles.heroImg}>
        <View style={styles.heroOverlay}>
          <Text style={styles.headline}>Yönetim Merkezi</Text>
          <Text style={styles.sub}>Sistem yönetimi, içerik onayı ve kampüs operasyonları.</Text>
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
              navigation.navigate(item.route);
            }}
          >
            <View style={[styles.iconWrap, { backgroundColor: item.color }]}>
              <MaterialCommunityIcons name={item.icon} size={32} color="#fff" />
            </View>
            <Text style={styles.tileTitle}>{item.title}</Text>
            <Text style={styles.tileSub}>{item.subtitle}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
    <AiChatFab />
    </View>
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
  tile: {
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    shadowColor: "#0f172a",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  iconWrap: {
    width: 52,
    height: 52,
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
