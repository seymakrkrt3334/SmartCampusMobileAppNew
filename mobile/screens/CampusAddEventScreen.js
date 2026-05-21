import React, { useLayoutEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as SecureStore from "expo-secure-store";
import CAMPUS_COLORS from "../constants/campusColors";
import { canManageCampusContent } from "../constants/campusPermissions";
import { createCampusEvent } from "../services/campusApi";
import { safeGoBack } from "../navigation/stackHeaderOptions";

export default function CampusAddEventScreen({ navigation }) {
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");

  useLayoutEffect(() => {
    let cancelled = false;
    (async () => {
      const role = await SecureStore.getItemAsync("userRole");
      if (!cancelled && !canManageCampusContent(role)) {
        safeGoBack(navigation);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigation]);

  const handleSubmit = async () => {
    if (!title.trim() || !description.trim()) {
      Alert.alert("Eksik", "Başlık ve açıklama zorunludur.");
      return;
    }
    if (title.trim().length < 3) {
      Alert.alert("Eksik", "Başlık en az 3 karakter olmalı.");
      return;
    }
    if (description.trim().length < 5) {
      Alert.alert("Eksik", "Açıklama çok kısa.");
      return;
    }
    try {
      await createCampusEvent({
        title: title.trim(),
        description: description.trim(),
        location: location.trim() || "Campus",
        category: category.trim() || "General",
        date: new Date().toISOString(),
      });
      Alert.alert("Tamam", "Etkinlik yayınlandı.");
      safeGoBack(navigation);
    } catch {
      Alert.alert("Hata", "Etkinlik oluşturulamadı.");
    }
  };

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        placeholder="Başlık"
        value={title}
        onChangeText={setTitle}
      />
      <TextInput
        style={styles.input}
        placeholder="Konum"
        value={location}
        onChangeText={setLocation}
      />
      <TextInput
        style={styles.input}
        placeholder="Kategori"
        value={category}
        onChangeText={setCategory}
      />
      <TextInput
        style={[styles.input, styles.textarea]}
        placeholder="Açıklama"
        multiline
        value={description}
        onChangeText={setDescription}
      />
      <Pressable style={styles.button} onPress={handleSubmit}>
        <Text style={styles.buttonText}>Etkinliği Yayınla</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: CAMPUS_COLORS.background, padding: 16 },
  input: {
    backgroundColor: CAMPUS_COLORS.card,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  textarea: { minHeight: 120, textAlignVertical: "top" },
  button: {
    backgroundColor: CAMPUS_COLORS.primary,
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 13,
  },
  buttonText: { color: "#fff", fontWeight: "700" },
});
