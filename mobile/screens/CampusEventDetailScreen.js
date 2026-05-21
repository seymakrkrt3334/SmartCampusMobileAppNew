import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import CampusCard from "../components/CampusCard";
import CAMPUS_COLORS from "../constants/campusColors";
import { safeGoBack } from "../navigation/stackHeaderOptions";

export default function CampusEventDetailScreen({ route }) {
  const navigation = useNavigation();
  const item = route.params?.item;

  if (!item) {
    safeGoBack(navigation);
    return null;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <CampusCard>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Etkinlik</Text>
        </View>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.meta}>{new Date(item.date).toLocaleString("tr-TR")}</Text>
        {item.location ? <Text style={styles.location}>{item.location}</Text> : null}
        <Text style={styles.body}>{item.description || item.content}</Text>
      </CampusCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  content: { padding: 16 },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: "#EAF7EE",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 12,
  },
  badgeText: { color: "#15803D", fontWeight: "700", fontSize: 12 },
  title: { color: CAMPUS_COLORS.text, fontSize: 22, fontWeight: "800", marginBottom: 8 },
  meta: { color: CAMPUS_COLORS.subtext, marginBottom: 6 },
  location: { color: CAMPUS_COLORS.subtext, marginBottom: 12, fontWeight: "600" },
  body: { color: CAMPUS_COLORS.text, lineHeight: 22 },
});
