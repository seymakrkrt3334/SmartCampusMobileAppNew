import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as SecureStore from "expo-secure-store";
import CAMPUS_COLORS from "../constants/campusColors";
import CAMPUS_IMAGES from "../constants/campusImages";
import { resetToLoginRoute } from "../navigation/rootNavigation";
import { getAuthMe, patchMyAvatarUrl } from "../services/campusApi";

const ROWS = [
  {
    key: "news",
    title: "Duyurular",
    subtitle: "Tüm kampüs duyuruları",
    icon: "bullhorn-outline",
    route: "CampusAnnouncements",
  },
  {
    key: "events",
    title: "Etkinlikler",
    subtitle: "Etkinlik listesi",
    icon: "calendar-star",
    route: "CampusEvents",
  },
  {
    key: "rooms",
    title: "Sınıflar",
    subtitle: "Salonlar ve kapasite",
    icon: "door",
    route: "CampusClassrooms",
  },
  {
    key: "feedback",
    title: "Geri bildirim",
    subtitle: "Kampüs / IT mesajı",
    icon: "message-text-outline",
    route: "MenuFeedback",
  },
];

export default function StudentMoreScreen({ navigation }) {
  const [avatarUrlDraft, setAvatarUrlDraft] = useState("");
  const [savingAvatar, setSavingAvatar] = useState(false);

  useEffect(() => {
    navigation.setOptions({
      title: "Servisler",
    });
  }, [navigation]);

  useEffect(() => {
    getAuthMe()
      .then((u) => setAvatarUrlDraft((u?.avatarUrl && String(u.avatarUrl)) || ""))
      .catch(() => setAvatarUrlDraft(""));
  }, []);

  const saveAvatar = async () => {
    const v = avatarUrlDraft.trim();
    if (v && !/^https:\/\//i.test(v)) {
      Alert.alert("Adres", "Profil fotoğrafı yalnızca https:// ile başlayan bir bağlantı olabilir.");
      return;
    }
    setSavingAvatar(true);
    try {
      await patchMyAvatarUrl(v === "" ? null : v);
      Alert.alert("Tamam", "Profil fotoğrafı güncellendi. Ana sayfayı yenileyerek görebilirsiniz.");
    } catch (e) {
      Alert.alert("Hata", e.response?.data?.message || "Kaydedilemedi.");
    } finally {
      setSavingAvatar(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <ImageBackground source={{ uri: CAMPUS_IMAGES.moreHero }} style={styles.hero} imageStyle={styles.heroImg}>
        <View style={styles.heroOverlay}>
          <Text style={styles.head}>Servisler</Text>
          <Text style={styles.sub}>Duyuru, etkinlik, sınıflar ve geri bildirim.</Text>
        </View>
      </ImageBackground>

      <View style={styles.profileCard}>
        <Text style={styles.profileTitle}>Profil fotoğrafı</Text>
        <Text style={styles.profileHint}>HTTPS ile başlayan görsel adresi (ör. üniversite / OBS).</Text>
        <TextInput
          style={styles.profileInput}
          placeholder="https://..."
          placeholderTextColor={CAMPUS_COLORS.subtext}
          value={avatarUrlDraft}
          onChangeText={setAvatarUrlDraft}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Pressable
          style={[styles.profileSave, savingAvatar && { opacity: 0.75 }]}
          onPress={saveAvatar}
          disabled={savingAvatar}
        >
          {savingAvatar ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.profileSaveText}>Fotoğrafı kaydet</Text>
          )}
        </Pressable>
      </View>

      <View style={styles.grid}>
        {ROWS.map((row) => (
          <Pressable
            key={row.key}
            style={({ pressed }) => [styles.tile, pressed && { opacity: 0.92 }]}
            onPress={() => navigation.navigate(row.route)}
          >
            <View style={styles.iconWrap}>
              <MaterialCommunityIcons name={row.icon} size={28} color={CAMPUS_COLORS.primary} />
            </View>
            <Text style={styles.tileTitle}>{row.title}</Text>
            <Text style={styles.tileSub}>{row.subtitle}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        style={styles.logout}
        onPress={async () => {
          await SecureStore.deleteItemAsync("accessToken");
          await SecureStore.deleteItemAsync("userRole");
          resetToLoginRoute();
        }}
      >
        <MaterialCommunityIcons name="logout" size={22} color={CAMPUS_COLORS.danger} />
        <Text style={styles.logoutText}>Çıkış yap</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  content: { padding: 20, paddingBottom: 40 },
  hero: {
    minHeight: 132,
    borderRadius: 18,
    marginBottom: 16,
    overflow: "hidden",
  },
  heroImg: { borderRadius: 18 },
  heroOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 18,
    backgroundColor: "rgba(15,23,42,0.42)",
  },
  head: { fontSize: 22, fontWeight: "800", color: "#fff" },
  sub: { marginTop: 6, color: "#DDE8FF", fontSize: 14, lineHeight: 20 },
  profileCard: {
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    marginBottom: 16,
  },
  profileTitle: { fontSize: 16, fontWeight: "800", color: CAMPUS_COLORS.text },
  profileHint: { marginTop: 6, fontSize: 13, color: CAMPUS_COLORS.subtext, lineHeight: 18 },
  profileInput: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: CAMPUS_COLORS.text,
    backgroundColor: CAMPUS_COLORS.background,
  },
  profileSave: {
    marginTop: 12,
    backgroundColor: CAMPUS_COLORS.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  profileSaveText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  grid: { gap: 12 },
  tile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: CAMPUS_COLORS.softBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  tileTitle: { fontSize: 16, fontWeight: "700", color: CAMPUS_COLORS.text },
  tileSub: { fontSize: 13, color: CAMPUS_COLORS.subtext, marginTop: 2 },
  logout: {
    marginTop: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,77,77,0.35)",
    backgroundColor: "rgba(255,77,77,0.08)",
  },
  logoutText: { color: CAMPUS_COLORS.danger, fontWeight: "700", fontSize: 16 },
});
