import React from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CampusCard from "../components/CampusCard";
import CampusDecorBackground from "../components/CampusDecorBackground";
import CAMPUS_COLORS from "../constants/campusColors";
import { getCampusClassrooms } from "../services/campusApi";

function groupClassroomsByBuilding(rows) {
  const map = new Map();
  for (const r of rows || []) {
    const b = String(r.building || "Diğer").trim() || "Diğer";
    if (!map.has(b)) map.set(b, []);
    map.get(b).push(r);
  }
  const sections = [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "tr"))
    .map(([title, data]) => ({
      title,
      data: [...data].sort((x, y) => String(x.room).localeCompare(String(y.room), "tr", { numeric: true })),
    }));
  return sections;
}

function matchesQuery(item, q) {
  if (!q) return true;
  const s = q.toLowerCase();
  return (
    String(item.building || "").toLowerCase().includes(s) ||
    String(item.room || "").toLowerCase().includes(s) ||
    String(item.info || "").toLowerCase().includes(s)
  );
}

export default function CampusMapScreen() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 12);
  const [loading, setLoading] = React.useState(true);
  const [classrooms, setClassrooms] = React.useState([]);
  const [query, setQuery] = React.useState("");

  useFocusEffect(
    React.useCallback(() => {
      setLoading(true);
      getCampusClassrooms()
        .then(setClassrooms)
        .catch(() => setClassrooms([]))
        .finally(() => setLoading(false));
    }, [])
  );

  const filtered = React.useMemo(() => {
    const q = query.trim();
    return classrooms.filter((c) => matchesQuery(c, q));
  }, [classrooms, query]);

  const sections = React.useMemo(() => groupClassroomsByBuilding(filtered), [filtered]);

  const openMaps = (item) => {
    const label = `${item.building} ${item.room} Hasan Kalyoncu Üniversitesi Gaziantep`;
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(label)}`;
    Linking.openURL(url).catch(() => {});
  };

  if (loading) {
    return (
      <View style={styles.screenRoot}>
        <CampusDecorBackground />
        <View style={[styles.center, { paddingBottom: bottomPad }]}>
          <ActivityIndicator color={CAMPUS_COLORS.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screenRoot}>
      <CampusDecorBackground />
      <View style={styles.screen}>
      <View style={styles.hero}>
        <MaterialCommunityIcons name="map-search-outline" size={28} color={CAMPUS_COLORS.primary} />
        <Text style={styles.heroTitle}>Salon ve binalar</Text>
        <Text style={styles.heroSub}>
          Aşağıda kampüs derslikleri bina bazında gruplanır. Satıra dokunarak harici haritada arama açabilirsiniz.
        </Text>
      </View>

      <View style={styles.searchWrap}>
        <MaterialCommunityIcons name="magnify" size={22} color={CAMPUS_COLORS.subtext} />
        <TextInput
          style={styles.searchInput}
          placeholder="Bina, salon veya açıklama ara…"
          placeholderTextColor={CAMPUS_COLORS.subtext}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
        />
        {query.length > 0 ? (
          <Pressable onPress={() => setQuery("")} hitSlop={10}>
            <MaterialCommunityIcons name="close-circle" size={22} color={CAMPUS_COLORS.subtext} />
          </Pressable>
        ) : null}
      </View>

      <CampusCard style={styles.tipCard}>
        <Text style={styles.tipTitle}>İpucu</Text>
        <Text style={styles.tipBody}>
          Kampüs içi yön tarifi resmi kaynaklar ve yönetim duyuruları ile güncellenir. Acil durumlarda güvenlik ve 112.
        </Text>
      </CampusCard>

      <SectionList
        style={{ flex: 1 }}
        sections={sections}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingBottom: bottomPad + 24, paddingHorizontal: 16, paddingTop: 4 }}
        stickySectionHeadersEnabled
        ListEmptyComponent={
          <Text style={styles.empty}>
            {classrooms.length === 0 ? "Salon listesi yüklenemedi veya boş." : "Aramanızla eşleşen salon yok."}
          </Text>
        }
        renderSectionHeader={({ section: { title } }) => (
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{title}</Text>
          </View>
        )}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => openMaps(item)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.room}>{item.room}</Text>
              <Text style={styles.meta}>{item.info}</Text>
              <Text style={styles.cap}>Kapasite: {item.capacity}</Text>
            </View>
            <MaterialCommunityIcons name="map-marker-radius" size={26} color={CAMPUS_COLORS.primary} />
          </Pressable>
        )}
      />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  screen: { flex: 1, backgroundColor: "transparent" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "transparent" },
  hero: { paddingHorizontal: 16, paddingBottom: 8 },
  heroTitle: { marginTop: 8, fontSize: 20, fontWeight: "800", color: CAMPUS_COLORS.text },
  heroSub: { marginTop: 6, fontSize: 14, color: CAMPUS_COLORS.subtext, lineHeight: 20 },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, color: CAMPUS_COLORS.text, fontSize: 15, paddingVertical: 0 },
  tipCard: { marginHorizontal: 16, marginBottom: 10 },
  tipTitle: { fontWeight: "800", color: CAMPUS_COLORS.text, marginBottom: 4 },
  tipBody: { color: CAMPUS_COLORS.subtext, fontSize: 13, lineHeight: 19 },
  sectionHead: {
    backgroundColor: "rgba(255,255,255,0.72)",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: CAMPUS_COLORS.border,
  },
  sectionTitle: { fontSize: 13, fontWeight: "800", color: CAMPUS_COLORS.primary, letterSpacing: 0.3 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: CAMPUS_COLORS.border,
  },
  room: { fontSize: 16, fontWeight: "800", color: CAMPUS_COLORS.text },
  meta: { color: CAMPUS_COLORS.subtext, marginTop: 4, fontSize: 13, lineHeight: 18 },
  cap: { color: CAMPUS_COLORS.text, marginTop: 4, fontSize: 12 },
  empty: { color: CAMPUS_COLORS.subtext, paddingVertical: 20, textAlign: "center" },
});
