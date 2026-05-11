import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import CampusCard from "../components/CampusCard";
import CAMPUS_COLORS from "../constants/campusColors";

export default function CampusAnnouncementDetailScreen({ route }) {
  const { item } = route.params;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <CampusCard>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Announcement</Text>
        </View>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.meta}>{new Date(item.date).toLocaleString()}</Text>
        <Text style={styles.body}>{item.content}</Text>
      </CampusCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  content: { padding: 16 },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: "#EAF2FF",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 12,
  },
  badgeText: { color: CAMPUS_COLORS.primaryDark, fontWeight: "700", fontSize: 12 },
  title: { color: CAMPUS_COLORS.text, fontSize: 22, fontWeight: "800", marginBottom: 8 },
  meta: { color: CAMPUS_COLORS.subtext, marginBottom: 12 },
  body: { color: CAMPUS_COLORS.text, lineHeight: 22 },
});
