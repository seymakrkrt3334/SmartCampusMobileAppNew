import React from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CampusCard from "../components/CampusCard";
import CampusDecorBackground from "../components/CampusDecorBackground";
import CAMPUS_COLORS from "../constants/campusColors";
import { goAdminDailyNotes, goCampusEventDetail } from "../navigation/navigationHelpers";
import { getAdminDailyNotes, getCampusEvents } from "../services/campusApi";

function formatTime(d) {
  return d.toLocaleString("tr-TR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dayGroupLabel(date) {
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startThat = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = Math.round((startThat - startToday) / (24 * 60 * 60 * 1000));
  if (diff === 0) return "Bugün";
  if (diff === 1) return "Yarın";
  if (diff > 1 && diff < 7) return "Bu hafta";
  return "Sonraki günler";
}

function buildTimeline(notes, events) {
  const items = [];
  for (const n of notes || []) {
    if (n.completedAt) continue;
    const at = new Date(n.scheduledAt);
    if (!Number.isFinite(at.getTime())) continue;
    items.push({
      id: `note-${n.id}`,
      kind: "note",
      at,
      title: n.title,
      subtitle: n.body || "Günlük not",
      location: null,
    });
  }
  for (const e of events || []) {
    const at = new Date(e.date);
    if (!Number.isFinite(at.getTime())) continue;
    items.push({
      id: `event-${e.id}`,
      kind: "event",
      at,
      title: e.title,
      subtitle: e.category || "Kampüs etkinliği",
      location: e.location,
      raw: e,
    });
  }
  items.sort((a, b) => a.at.getTime() - b.at.getTime());
  return items;
}

function groupByDay(items) {
  const map = new Map();
  for (const item of items) {
    const key = dayGroupLabel(item.at);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  const order = ["Bugün", "Yarın", "Bu hafta", "Sonraki günler"];
  return order
    .filter((k) => map.has(k))
    .map((k) => ({ label: k, items: map.get(k) }));
}

export default function AdminProgramScreen({ navigation }) {
  React.useLayoutEffect(() => {
    navigation.setOptions({ title: "Yönetim programı" });
  }, [navigation]);

  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 12) + 24;
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [timeline, setTimeline] = React.useState([]);

  const load = React.useCallback((silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    Promise.all([getAdminDailyNotes(), getCampusEvents()])
      .then(([notesData, events]) => {
        setTimeline(buildTimeline(notesData?.notes || [], events || []));
      })
      .catch(() => setTimeline([]))
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      load(false);
      const id = setInterval(() => load(true), 60_000);
      return () => clearInterval(id);
    }, [load])
  );

  const groups = React.useMemo(() => groupByDay(timeline), [timeline]);
  const now = Date.now();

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

  return (
    <View style={styles.root}>
      <CampusDecorBackground />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
      >
        <View style={styles.headerBlock}>
          <Text style={styles.headerTitle}>Yönetim programı</Text>
          <Text style={styles.headerSub}>
            Günlük notlarınız ve kampüs etkinlikleri tek zaman çizelgesinde. Ders programı yok;
            ajanda görünümü.
          </Text>
        </View>

        <Pressable style={styles.addRow} onPress={() => goAdminDailyNotes()}>
          <MaterialCommunityIcons name="notebook-plus-outline" size={22} color="#fff" />
          <Text style={styles.addRowText}>Günlük not ekle</Text>
        </Pressable>

        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, styles.dotNote]} />
            <Text style={styles.legendText}>Görev (not)</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, styles.dotEvent]} />
            <Text style={styles.legendText}>Etkinlik</Text>
          </View>
        </View>

        {timeline.length === 0 ? (
          <CampusCard>
            <Text style={styles.emptyTitle}>Program boş</Text>
            <Text style={styles.emptyBody}>
              Günlük notlarım’dan görev ekleyin veya etkinlik oluşturun; burada saat sırasıyla
              görünür.
            </Text>
          </CampusCard>
        ) : (
          groups.map((group) => (
            <View key={group.label} style={styles.group}>
              <Text style={styles.groupTitle}>{group.label}</Text>
              {group.items.map((item) => {
                const isPast = item.at.getTime() < now - 5 * 60_000;
                const isNow =
                  item.at.getTime() <= now + 30 * 60_000 && item.at.getTime() >= now - 15 * 60_000;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      if (item.kind === "event" && item.raw) {
                        goCampusEventDetail(navigation, item.raw);
                      } else {
                        goAdminDailyNotes();
                      }
                    }}
                  >
                    <CampusCard>
                      <View style={styles.cardRow}>
                        <View
                          style={[
                            styles.timeCol,
                            item.kind === "event" ? styles.timeColEvent : styles.timeColNote,
                          ]}
                        >
                          <Text style={styles.timeText}>
                            {item.at.toLocaleTimeString("tr-TR", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </Text>
                          <Text style={styles.dateMini}>{formatTime(item.at)}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={styles.badgeRow}>
                            <View
                              style={[
                                styles.badge,
                                item.kind === "event" ? styles.badgeEvent : styles.badgeNote,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.badgeText,
                                  item.kind === "event" ? styles.badgeTextEvent : styles.badgeTextNote,
                                ]}
                              >
                                {item.kind === "event" ? "ETKİNLİK" : "GÖREV"}
                              </Text>
                            </View>
                            {isNow ? (
                              <Text style={styles.nowTag}>Şimdi / yakın</Text>
                            ) : isPast ? (
                              <Text style={styles.pastTag}>Geçti</Text>
                            ) : null}
                          </View>
                          <Text style={styles.cardTitle}>{item.title}</Text>
                          <Text style={styles.cardSub} numberOfLines={2}>
                            {item.subtitle}
                          </Text>
                          {item.location ? (
                            <Text style={styles.cardLoc} numberOfLines={1}>
                              Yer: {item.location}
                            </Text>
                          ) : null}
                        </View>
                        <MaterialCommunityIcons
                          name="chevron-right"
                          size={22}
                          color={CAMPUS_COLORS.subtext}
                        />
                      </View>
                    </CampusCard>
                  </Pressable>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: 16, paddingTop: 12 },
  headerBlock: { marginBottom: 12 },
  headerTitle: { fontSize: 22, fontWeight: "800", color: CAMPUS_COLORS.text },
  headerSub: { marginTop: 6, fontSize: 13, color: CAMPUS_COLORS.subtext, lineHeight: 18 },
  addRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: CAMPUS_COLORS.primary,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  addRowText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  legend: { flexDirection: "row", gap: 16, marginBottom: 12 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotNote: { backgroundColor: "#7c3aed" },
  dotEvent: { backgroundColor: "#ea580c" },
  legendText: { fontSize: 12, color: CAMPUS_COLORS.subtext, fontWeight: "600" },
  group: { marginBottom: 8 },
  groupTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: CAMPUS_COLORS.primaryDark,
    marginBottom: 8,
    marginTop: 4,
  },
  cardRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  timeCol: {
    width: 72,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: "center",
  },
  timeColNote: { backgroundColor: "#ede9fe" },
  timeColEvent: { backgroundColor: "#ffedd5" },
  timeText: { fontWeight: "800", fontSize: 15, color: CAMPUS_COLORS.text },
  dateMini: { fontSize: 9, color: CAMPUS_COLORS.subtext, marginTop: 4, textAlign: "center" },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeNote: { backgroundColor: "#ede9fe" },
  badgeEvent: { backgroundColor: "#ffedd5" },
  badgeText: { fontSize: 10, fontWeight: "800" },
  badgeTextNote: { color: "#5b21b6" },
  badgeTextEvent: { color: "#c2410c" },
  nowTag: { fontSize: 11, fontWeight: "700", color: "#166534" },
  pastTag: { fontSize: 11, color: CAMPUS_COLORS.subtext },
  cardTitle: { fontSize: 16, fontWeight: "800", color: CAMPUS_COLORS.text },
  cardSub: { fontSize: 13, color: CAMPUS_COLORS.subtext, marginTop: 4, lineHeight: 18 },
  cardLoc: { fontSize: 12, color: CAMPUS_COLORS.primaryDark, marginTop: 6, fontWeight: "600" },
  emptyTitle: { fontWeight: "800", fontSize: 16, color: CAMPUS_COLORS.text },
  emptyBody: { marginTop: 8, color: CAMPUS_COLORS.subtext, lineHeight: 18, fontSize: 14 },
});
