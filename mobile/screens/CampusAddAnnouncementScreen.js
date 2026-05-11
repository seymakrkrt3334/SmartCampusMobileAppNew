import React, { useLayoutEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as SecureStore from "expo-secure-store";
import CampusDecorBackground from "../components/CampusDecorBackground";
import CAMPUS_COLORS from "../constants/campusColors";
import { canManageCampusContent } from "../constants/campusPermissions";
import { createCampusAnnouncement } from "../services/campusApi";

export default function CampusAddAnnouncementScreen({ navigation }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [content, setContent] = useState("");

  useLayoutEffect(() => {
    let cancelled = false;
    (async () => {
      const role = await SecureStore.getItemAsync("userRole");
      if (!cancelled && !canManageCampusContent(role)) {
        navigation.goBack();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigation]);

  const handleSubmit = async () => {
    if (!title.trim() || !content.trim()) {
      Alert.alert("Error", "Fill all fields.");
      return;
    }
    try {
      await createCampusAnnouncement({
        title: title.trim(),
        content: content.trim(),
        category: category.trim() || "General",
        date: new Date().toISOString(),
      });
      Alert.alert("Success", "Announcement added.");
      navigation.goBack();
    } catch {
      Alert.alert("Error", "Create failed.");
    }
  };

  return (
    <View style={styles.screen}>
      <CampusDecorBackground />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <Text style={styles.title}>Duyuru Ekle</Text>
          <Text style={styles.sub}>Yayınladığın içerik tüm öğrenci ve personele görünür.</Text>
        </View>
        <TextInput
          style={styles.input}
          placeholder="Başlık"
          placeholderTextColor={CAMPUS_COLORS.subtext}
          value={title}
          onChangeText={setTitle}
        />
        <TextInput
          style={styles.input}
          placeholder="Kategori (örn. Genel, Akademik)"
          placeholderTextColor={CAMPUS_COLORS.subtext}
          value={category}
          onChangeText={setCategory}
        />
        <TextInput
          style={[styles.input, styles.textarea]}
          placeholder="İçerik — duyuru metnini buraya yazın"
          placeholderTextColor={CAMPUS_COLORS.subtext}
          multiline
          value={content}
          onChangeText={setContent}
        />
        <Pressable style={styles.button} onPress={handleSubmit}>
          <Text style={styles.buttonText}>Duyuruyu Yayınla</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  scroll: { flex: 1, backgroundColor: "transparent" },
  container: { flexGrow: 1, padding: 16, paddingBottom: 32 },
  hero: { marginBottom: 14 },
  title: { color: CAMPUS_COLORS.text, fontSize: 24, fontWeight: "800" },
  sub: { color: CAMPUS_COLORS.subtext, marginTop: 6, lineHeight: 20 },
  input: {
    backgroundColor: CAMPUS_COLORS.card,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    color: CAMPUS_COLORS.text,
    fontSize: 16,
  },
  textarea: { minHeight: 140, textAlignVertical: "top" },
  button: {
    backgroundColor: CAMPUS_COLORS.primary,
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 13,
  },
  buttonText: { color: "#fff", fontWeight: "700" },
});
