import React from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import CampusCard from "../components/CampusCard";
import CAMPUS_COLORS from "../constants/campusColors";

export default function CampusEventDetailScreen({ route }) {
  const { item } = route.params;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <CampusCard>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Campus Event</Text>
        </View>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.meta}>{new Date(item.date).toLocaleString()}</Text>
        <Text style={styles.body}>{item.description || item.content}</Text>
        <Pressable
          style={styles.button}
          onPress={() => Alert.alert("Success", "You joined the event.")}
        >
          <Text style={styles.buttonText}>Join Event</Text>
        </Pressable>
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
  meta: { color: CAMPUS_COLORS.subtext, marginBottom: 12 },
  body: { color: CAMPUS_COLORS.text, lineHeight: 22, marginBottom: 14 },
  button: {
    backgroundColor: CAMPUS_COLORS.primary,
    borderRadius: 10,
    alignItems: "center",
    paddingVertical: 12,
  },
  buttonText: { color: "#fff", fontWeight: "700" },
});
