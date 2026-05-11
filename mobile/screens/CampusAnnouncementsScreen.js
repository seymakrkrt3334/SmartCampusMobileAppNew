import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import * as SecureStore from "expo-secure-store";
import CampusCard from "../components/CampusCard";
import CampusDecorBackground from "../components/CampusDecorBackground";
import CAMPUS_COLORS from "../constants/campusColors";
import { canManageCampusContent } from "../constants/campusPermissions";
import {
  deleteCampusAnnouncement,
  getCampusAnnouncements,
} from "../services/campusApi";

export default function CampusAnnouncementsScreen({ navigation }) {
  const [loading, setLoading] = useState(false);
  const [announcements, setAnnouncements] = useState([]);
  const [searchText, setSearchText] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [userRole, setUserRole] = useState(null);

  const loadAnnouncements = async () => {
    setLoading(true);
    try {
      const data = await getCampusAnnouncements();
      setAnnouncements(data);
    } catch {
      setAnnouncements([]);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;
      SecureStore.getItemAsync("userRole").then((r) => {
        if (active) setUserRole(r);
      });
      loadAnnouncements();
      return () => {
        active = false;
      };
    }, [])
  );

  const onRefresh = async () => {
    try {
      setRefreshing(true);
      const data = await getCampusAnnouncements();
      setAnnouncements(data);
    } finally {
      setRefreshing(false);
    }
  };

  const handleDelete = (id) => {
    Alert.alert("Delete Announcement", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteCampusAnnouncement(id);
            await loadAnnouncements();
          } catch {
            Alert.alert("Error", "Delete failed.");
          }
        },
      },
    ]);
  };

  const filtered = announcements.filter((item) =>
    (item.title || "").toLowerCase().includes(searchText.toLowerCase())
  );

  if (loading) {
    return (
      <View style={styles.root}>
        <CampusDecorBackground />
        <View style={styles.center}>
          <ActivityIndicator color={CAMPUS_COLORS.primary} />
        </View>
      </View>
    );
  }

  const canEdit = canManageCampusContent(userRole);

  return (
    <View style={styles.root}>
      <CampusDecorBackground />
      <View style={styles.container}>
      <View style={styles.headerWrap}>
        <Text style={styles.headerTitle}>Kampüs Duyuruları</Text>
        <Text style={styles.headerSub}>Tüm resmi içerikleri burada görebilirsin.</Text>
      </View>
      {canEdit ? (
        <Pressable
          style={styles.addButton}
          onPress={() => navigation.navigate("CampusAddAnnouncement")}
        >
          <Text style={styles.addButtonText}>+ Duyuru Ekle</Text>
        </Pressable>
      ) : null}
      <TextInput
        style={styles.searchInput}
        placeholder="Duyuru ara..."
        placeholderTextColor={CAMPUS_COLORS.subtext}
        value={searchText}
        onChangeText={setSearchText}
      />
      <FlatList
        contentContainerStyle={styles.content}
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        refreshing={refreshing}
        onRefresh={onRefresh}
        renderItem={({ item }) => (
          <CampusCard>
            {canEdit ? (
              <Pressable style={styles.deleteBtn} onPress={() => handleDelete(item.id)}>
                <Text style={styles.deleteText}>Sil</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => navigation.push("MenuAnnouncementDetail", { item })}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.meta}>
                {new Date(item.date).toLocaleString()} - {item.category || "Genel"}
              </Text>
              <Text style={styles.desc}>{item.content}</Text>
            </Pressable>
          </CampusCard>
        )}
        ListEmptyComponent={<Text style={styles.empty}>Duyuru bulunamadı.</Text>}
        style={styles.list}
      />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  container: { flex: 1, backgroundColor: "transparent" },
  list: { flex: 1, backgroundColor: "transparent" },
  headerWrap: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  headerTitle: { color: CAMPUS_COLORS.text, fontSize: 22, fontWeight: "800" },
  headerSub: { color: CAMPUS_COLORS.subtext, marginTop: 4, marginBottom: 4 },
  content: { paddingHorizontal: 16, paddingBottom: 24 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "transparent" },
  addButton: {
    backgroundColor: CAMPUS_COLORS.primary,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  addButtonText: { color: "#fff", fontWeight: "700" },
  searchInput: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: CAMPUS_COLORS.card,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: CAMPUS_COLORS.text,
    fontSize: 15,
  },
  deleteBtn: {
    position: "absolute",
    right: 0,
    top: 0,
    zIndex: 2,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  deleteText: { color: CAMPUS_COLORS.danger, fontWeight: "700" },
  title: { color: CAMPUS_COLORS.text, fontSize: 16, fontWeight: "700" },
  meta: { color: CAMPUS_COLORS.subtext, marginTop: 4, marginBottom: 8 },
  desc: { color: CAMPUS_COLORS.text },
  empty: { textAlign: "center", color: CAMPUS_COLORS.subtext, marginTop: 30 },
});
