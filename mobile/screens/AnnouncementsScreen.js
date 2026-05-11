import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import * as SecureStore from "expo-secure-store";
import { useFocusEffect } from "@react-navigation/native";
import { API_BASE_URL } from "../config/apiBaseUrl";
import CAMPUS_COLORS from "../constants/campusColors";
import { resetToLoginRoute } from "../navigation/rootNavigation";

export default function AnnouncementsScreen({ navigation }) {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAnnouncements = useCallback(async () => {
    const token = await SecureStore.getItemAsync("accessToken");
    if (!token) {
      setAnnouncements([]);
      return;
    }

    const response = await axios.get(`${API_BASE_URL}/api/announcements`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    setAnnouncements(response.data.announcements || []);
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchAnnouncements()
        .catch(() => {})
        .finally(() => setLoading(false));
    }, [fetchAnnouncements])
  );

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable style={styles.headerLogout} onPress={handleLogout}>
          <Text style={styles.headerLogoutText}>Logout</Text>
        </Pressable>
      ),
    });
  });

  const handleLogout = async () => {
    await SecureStore.deleteItemAsync("accessToken");
    await SecureStore.deleteItemAsync("userRole");
    resetToLoginRoute();
  };

  const renderItem = ({ item }) => (
    <View style={styles.announcementCard}>
      <Text style={styles.announcementTitle}>{item.title}</Text>
      <Text style={styles.announcementContent}>{item.content}</Text>
      <Text style={styles.announcementDate}>{new Date(item.date).toLocaleString()}</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loaderWrap}>
        <ActivityIndicator size="large" color={CAMPUS_COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={announcements}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.listWrap}
        ListHeaderComponent={
          <View>
            <Text style={styles.pageTitle}>Campus Announcements</Text>
            <Pressable
              style={styles.moduleButton}
              onPress={() =>
                navigation.navigate("StudentMain", {
                  screen: "HomeTab",
                  params: { screen: "CampusHome" },
                })
              }
            >
              <Text style={styles.moduleButtonText}>Open My Campus Module</Text>
            </Pressable>
          </View>
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>No announcements published yet.</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: CAMPUS_COLORS.background,
  },
  loaderWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: CAMPUS_COLORS.background,
  },
  listWrap: {
    padding: 20,
    paddingBottom: 40,
  },
  pageTitle: {
    color: CAMPUS_COLORS.text,
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 14,
  },
  moduleButton: {
    backgroundColor: CAMPUS_COLORS.primary,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 14,
    alignSelf: "flex-start",
  },
  moduleButtonText: {
    color: CAMPUS_COLORS.card,
    fontWeight: "700",
    fontSize: 13,
  },
  announcementCard: {
    backgroundColor: CAMPUS_COLORS.card,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  announcementTitle: {
    color: CAMPUS_COLORS.text,
    fontSize: 16,
    fontWeight: "600",
  },
  announcementContent: {
    marginTop: 8,
    color: CAMPUS_COLORS.subtext,
    fontSize: 14,
  },
  announcementDate: {
    marginTop: 10,
    color: CAMPUS_COLORS.primaryDark,
    fontSize: 12,
    fontWeight: "600",
  },
  emptyText: {
    marginTop: 24,
    textAlign: "center",
    color: CAMPUS_COLORS.subtext,
  },
  headerLogout: {
    marginRight: 12,
  },
  headerLogoutText: {
    color: CAMPUS_COLORS.primaryDark,
    fontSize: 14,
    fontWeight: "500",
  },
});
