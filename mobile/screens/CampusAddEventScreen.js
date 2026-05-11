import React, { useLayoutEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as SecureStore from "expo-secure-store";
import CAMPUS_COLORS from "../constants/campusColors";
import { canManageCampusContent } from "../constants/campusPermissions";
import { createCampusEvent } from "../services/campusApi";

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
        navigation.goBack();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigation]);

  const handleSubmit = async () => {
    if (!title.trim() || !description.trim()) {
      Alert.alert("Error", "Please fill all fields.");
      return;
    }
    if (title.trim().length < 3) {
      Alert.alert("Error", "Title must be at least 3 characters.");
      return;
    }
    if (description.trim().length < 5) {
      Alert.alert("Error", "Description is too short.");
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
      Alert.alert("Success", "Event added successfully.");
      navigation.goBack();
    } catch {
      Alert.alert("Error", "Failed to add event.");
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.title}>Etkinlik Ekle</Text>
        <Text style={styles.sub}>Etkinlikler kampüs akışında listelenir.</Text>
      </View>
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
  hero: { marginBottom: 14 },
  title: { color: CAMPUS_COLORS.text, fontSize: 24, fontWeight: "800" },
  sub: { color: CAMPUS_COLORS.subtext, marginTop: 6 },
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
