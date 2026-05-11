import React from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CampusCard from "../components/CampusCard";
import CampusDecorBackground from "../components/CampusDecorBackground";
import CAMPUS_COLORS from "../constants/campusColors";
import { getCampusClassroomsStatus } from "../services/campusApi";
import { parseSlotRange } from "../utils/scheduleDayUtils";

/** Tek bir gün içindeki ders ve etkinliklerin sırlanmış birleşik listesi. */
function buildOccupancyList(scheduleItems = [], eventItems = []) {
  const list = [];
  for (const item of scheduleItems) {
    const slot = parseSlotRange(item.timeSlot);
    if (!slot) continue;
    list.push({
      kind: "class",
      startMin: slot.start,
      endMin: slot.end,
      timeText: item.timeSlot,
      title: item.courseName + (item.lessonKind === "LAB" ? " (LAB)" : ""),
      subtitle: [
        item.courseCode,
        item.programClass?.department?.name &&
          `${item.programClass.department.name} · ${item.programClass.classYear}. sınıf`,
        item.instructor,
      ]
        .filter(Boolean)
        .join(" · "),
      raw: item,
    });
  }
  for (const ev of eventItems) {
    const d = new Date(ev.date);
    if (!Number.isFinite(d.getTime())) continue;
    const startMin = d.getHours() * 60 + d.getMinutes();
    // Etkinlik bitiş saati alanı yok; varsayılan 90 dakika.
    const endMin = Math.min(startMin + 90, 24 * 60 - 1);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    list.push({
      kind: "event",
      startMin,
      endMin,
      timeText: `${hh}:${mm}`,
      title: ev.title || "Etkinlik",
      subtitle: ev.category ? `Etkinlik · ${ev.category}` : "Etkinlik",
      raw: ev,
    });
  }
  list.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  return list;
}

/**
 * Aynı sınıfın bugünkü tüm meşgul aralıklarına göre o anki / sıradaki durumu hesaplar.
 * Saat istemcinin yerel saati ile karşılaştırılır.
 */
function computeStatus(occupancy, nowMin) {
  if (!occupancy.length) {
    return { status: "free", current: null, next: null };
  }
  let current = null;
  let next = null;
  for (const slot of occupancy) {
    if (nowMin >= slot.startMin && nowMin < slot.endMin) {
      current = slot;
      break;
    }
    if (slot.startMin > nowMin && !next) {
      next = slot;
    }
  }
  if (current) return { status: "busy", current, next };
  if (next) return { status: "free", current: null, next };
  return { status: "free-done", current: null, next: null };
}

/** Görünüm için yardımcı: dakikadan "HH:MM" üret. */
function fmtClock(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Derslik adının kısa görünüm sürümü; isim "Mühendislik B-201" gibi geliyorsa
 * son token'ı oda adı olarak öne çıkartır.
 */
function shortenClassroomLabel(name) {
  const text = String(name || "").trim();
  if (!text) return { primary: "?", secondary: "" };
  const parts = text.split(/\s+/);
  if (parts.length === 1) return { primary: parts[0], secondary: "" };
  const room = parts[parts.length - 1];
  const building = parts.slice(0, -1).join(" ");
  return { primary: room, secondary: building };
}

/**
 * Verilen dolu derslik için anlamlı en yakın boş alternatifi seçer.
 * Aynı bina/derslik kanadına yakın olanlara öncelik verir.
 */
function pickNearestFreeAlternative(busyName, allClassrooms) {
  const free = allClassrooms.filter(
    (c) => c.name !== busyName && c.computed.status !== "busy"
  );
  if (!free.length) return null;
  const lower = String(busyName || "").toLowerCase();
  // Önce kelime eşleşmesi (aynı binayı paylaşan), sonra alfabetik en yakın.
  const tokens = lower.split(/\s+/).filter((t) => t.length >= 3);
  let best = null;
  let bestScore = -1;
  for (const cand of free) {
    const candLower = String(cand.name || "").toLowerCase();
    let score = 0;
    for (const t of tokens) {
      if (candLower.includes(t)) score += 2;
    }
    // Aynı sınıf serisi (B-201 → B-203 vb.) için kaba benzerlik
    if (lower.length && candLower.length && lower.charAt(lower.length - 3) === candLower.charAt(candLower.length - 3)) {
      score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best || free[0];
}

export default function CampusClassroomsScreen() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 12) + 16;
  const [loading, setLoading] = React.useState(true);
  const [searchText, setSearchText] = React.useState("");
  const [expanded, setExpanded] = React.useState({});
  const [tick, setTick] = React.useState(0);
  const [data, setData] = React.useState({
    serverNowIso: null,
    todayLabel: "",
    todayWeekdayIndex: 1,
    classrooms: [],
    todayScheduleEntries: [],
    todayEvents: [],
  });

  useFocusEffect(
    React.useCallback(() => {
      setLoading(true);
      getCampusClassroomsStatus()
        .then((payload) => setData(payload))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, [])
  );

  // Anlık etiketler değişsin diye dakikada bir yeniden render.
  React.useEffect(() => {
    const id = setInterval(() => setTick((x) => x + 1), 60 * 1000);
    return () => clearInterval(id);
  }, []);

  const rooms = React.useMemo(() => {
    // 1) Ders kayıtlarındaki tekil derslik isimleri (öncelikli kaynak; bugün ders olan sınıflar)
    const namesFromEntries = new Set(
      (data.todayScheduleEntries || [])
        .map((e) => String(e.classroom || "").trim())
        .filter(Boolean)
    );
    // 2) Etkinlik konumları
    for (const ev of data.todayEvents || []) {
      const loc = String(ev.location || "").trim();
      if (loc) namesFromEntries.add(loc);
    }
    // 3) Yönetici tarafından tanımlı sınıflar (Classroom tablosu) — bugün ders/etkinlik olmayanlar da listelensin.
    for (const c of data.classrooms || []) {
      const composed = [c.building, c.room].filter(Boolean).join(" ").trim();
      if (composed) namesFromEntries.add(composed);
    }

    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();

    const items = Array.from(namesFromEntries).map((name) => {
      const lower = name.toLowerCase();
      const entries = (data.todayScheduleEntries || []).filter(
        (e) => String(e.classroom || "").trim() === name
      );
      const events = (data.todayEvents || []).filter((ev) => {
        const loc = String(ev.location || "").trim().toLowerCase();
        if (!loc) return false;
        return loc === lower || loc.includes(lower) || lower.includes(loc);
      });
      const occupancy = buildOccupancyList(entries, events);
      const computed = computeStatus(occupancy, nowMin);
      const nextLabel = computed.next
        ? `${computed.next.timeText} · ${computed.next.title}`
        : null;
      return {
        name,
        entries,
        events,
        occupancy,
        computed,
        nextLabel,
      };
    });

    // Sıralama: önce DOLU (etkinlik için), sonra DOLU (ders için), sonra BOŞ.
    items.sort((a, b) => {
      const sa = a.computed.status === "busy" ? 0 : 1;
      const sb = b.computed.status === "busy" ? 0 : 1;
      if (sa !== sb) return sa - sb;
      // Aynı statü içinde isim alfabetik
      return a.name.localeCompare(b.name, "tr");
    });

    return items;
    // tick bağımlılığı: dakika geçtikçe nowMin yeniden hesaplansın.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, tick]);

  const filtered = React.useMemo(() => {
    const q = searchText.trim().toLocaleLowerCase("tr");
    if (!q) return rooms;
    return rooms.filter((r) => r.name.toLocaleLowerCase("tr").includes(q));
  }, [rooms, searchText]);

  const summary = React.useMemo(() => {
    const total = rooms.length;
    const busy = rooms.filter((r) => r.computed.status === "busy").length;
    const free = total - busy;
    return { total, busy, free };
  }, [rooms]);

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

  const toggleExpand = (name) => {
    setExpanded((p) => ({ ...p, [name]: !p[name] }));
  };

  const renderItem = ({ item }) => {
    const { primary, secondary } = shortenClassroomLabel(item.name);
    const isBusy = item.computed.status === "busy";
    const current = item.computed.current;
    const isEvent = current?.kind === "event";
    const showAlternative = isBusy && isEvent;
    const alternative = showAlternative ? pickNearestFreeAlternative(item.name, rooms) : null;
    const isOpen = !!expanded[item.name];

    return (
      <CampusCard>
        <View style={styles.row}>
          <View style={styles.roomTag}>
            <Text style={styles.roomTagText}>{primary}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={2}>
              {secondary || primary}
            </Text>
            {secondary ? (
              <Text style={styles.muted}>{primary}</Text>
            ) : null}
          </View>
          <View
            style={[
              styles.statusPill,
              isBusy ? styles.statusBusy : styles.statusFree,
            ]}
          >
            <View
              style={[
                styles.statusDot,
                isBusy ? styles.dotBusy : styles.dotFree,
              ]}
            />
            <Text
              style={[
                styles.statusText,
                isBusy ? styles.statusTextBusy : styles.statusTextFree,
              ]}
            >
              {isBusy ? "Dolu" : "Boş"}
            </Text>
          </View>
        </View>

        {current ? (
          <View style={[styles.currentBlock, isEvent && styles.currentEvent]}>
            <View style={styles.currentHead}>
              <MaterialCommunityIcons
                name={isEvent ? "calendar-star" : "book-open-variant"}
                size={18}
                color={isEvent ? "#7c2d12" : CAMPUS_COLORS.primaryDark}
              />
              <Text style={[styles.currentLabel, isEvent && styles.currentLabelEvent]}>
                {isEvent ? "Şu anda etkinlik var" : "Şu anda ders var"}
              </Text>
            </View>
            <Text style={styles.currentTitle}>{current.title}</Text>
            <Text style={styles.currentMeta}>
              {current.timeText}
              {current.endMin
                ? ` · ${fmtClock(current.endMin)} bitiyor`
                : ""}
            </Text>
            {current.subtitle ? (
              <Text style={styles.currentSubtitle}>{current.subtitle}</Text>
            ) : null}
            {alternative ? (
              <View style={styles.altBlock}>
                <MaterialCommunityIcons
                  name="signal-distance-variant"
                  size={16}
                  color={CAMPUS_COLORS.primaryDark}
                />
                <Text style={styles.altText}>
                  Bu sınıfta etkinlik olduğu için en yakın boş alternatif:{" "}
                  <Text style={styles.altEmphasis}>{alternative.name}</Text>
                </Text>
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.freeBlock}>
            <MaterialCommunityIcons
              name="check-circle-outline"
              size={18}
              color={CAMPUS_COLORS.success || "#15803d"}
            />
            <Text style={styles.freeBlockText}>
              Şu an müsait
              {item.nextLabel ? ` · sıradaki: ${item.nextLabel}` : ""}
            </Text>
          </View>
        )}

        <Pressable onPress={() => toggleExpand(item.name)} style={styles.expandRow}>
          <MaterialCommunityIcons
            name={isOpen ? "chevron-up" : "chevron-down"}
            size={18}
            color={CAMPUS_COLORS.subtext}
          />
          <Text style={styles.expandText}>
            Bugünün dolu saatleri ({item.occupancy.length})
          </Text>
        </Pressable>

        {isOpen ? (
          item.occupancy.length === 0 ? (
            <Text style={styles.emptyDay}>
              Bugün için bu sınıfta planlanmış ders veya etkinlik yok.
            </Text>
          ) : (
            <View style={styles.dayList}>
              {item.occupancy.map((slot, idx) => (
                <View
                  key={`${slot.kind}-${slot.raw?.id || idx}`}
                  style={[
                    styles.daySlot,
                    slot.kind === "event" && styles.daySlotEvent,
                  ]}
                >
                  <Text style={styles.daySlotTime}>{slot.timeText}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.daySlotTitle}>{slot.title}</Text>
                    {slot.subtitle ? (
                      <Text style={styles.daySlotSub}>{slot.subtitle}</Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          )
        ) : null}
      </CampusCard>
    );
  };

  return (
    <View style={styles.root}>
      <CampusDecorBackground />
      <View style={styles.summaryBar}>
        <Text style={styles.summaryDay}>
          {data.todayLabel || "Bugün"} · {summary.free} boş, {summary.busy} dolu / {summary.total} sınıf
        </Text>
        <Text style={styles.summaryHint}>
          Dolu sınıflarda dersin/etkinliğin bitiş saati gösterilir; etkinlik halinde en yakın boş sınıf önerilir.
        </Text>
      </View>
      <TextInput
        style={styles.search}
        value={searchText}
        onChangeText={setSearchText}
        placeholder="Sınıf veya bina ara..."
        placeholderTextColor={CAMPUS_COLORS.subtext}
      />
      <FlatList
        style={styles.list}
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
        data={filtered}
        keyExtractor={(item) => item.name}
        renderItem={renderItem}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {searchText
              ? "Aramayla eşleşen sınıf bulunamadı."
              : "Henüz tanımlı sınıf veya bugün için planlanmış ders/etkinlik yok."}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  list: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 4 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  summaryBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  summaryDay: {
    color: CAMPUS_COLORS.text,
    fontWeight: "800",
    fontSize: 15,
  },
  summaryHint: {
    color: CAMPUS_COLORS.subtext,
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
  search: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    backgroundColor: CAMPUS_COLORS.card,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: CAMPUS_COLORS.text,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  roomTag: {
    backgroundColor: CAMPUS_COLORS.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    minWidth: 64,
    alignItems: "center",
  },
  roomTagText: {
    color: CAMPUS_COLORS.primaryDark,
    fontWeight: "800",
    fontSize: 13,
  },
  title: { color: CAMPUS_COLORS.text, fontSize: 16, fontWeight: "700" },
  muted: { color: CAMPUS_COLORS.subtext, fontSize: 12, marginTop: 2 },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBusy: {
    backgroundColor: "#fef2f2",
    borderColor: "#fecaca",
  },
  statusFree: {
    backgroundColor: "#ecfdf5",
    borderColor: "#bbf7d0",
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  dotBusy: { backgroundColor: "#dc2626" },
  dotFree: { backgroundColor: "#15803d" },
  statusText: { fontWeight: "800", fontSize: 12 },
  statusTextBusy: { color: "#b91c1c" },
  statusTextFree: { color: "#166534" },
  currentBlock: {
    marginTop: 12,
    backgroundColor: "#fff7ed",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#fed7aa",
  },
  currentEvent: {
    backgroundColor: "#fee2e2",
    borderColor: "#fecaca",
  },
  currentHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  currentLabel: {
    color: CAMPUS_COLORS.primaryDark,
    fontWeight: "800",
    fontSize: 12,
  },
  currentLabelEvent: { color: "#7c2d12" },
  currentTitle: {
    marginTop: 6,
    color: CAMPUS_COLORS.text,
    fontWeight: "700",
    fontSize: 15,
  },
  currentMeta: {
    color: CAMPUS_COLORS.subtext,
    marginTop: 4,
    fontSize: 13,
    fontWeight: "600",
  },
  currentSubtitle: {
    color: CAMPUS_COLORS.text,
    marginTop: 4,
    fontSize: 13,
  },
  altBlock: {
    marginTop: 10,
    backgroundColor: "#eef2ff",
    borderRadius: 10,
    padding: 10,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderWidth: 1,
    borderColor: "#c7d2fe",
  },
  altText: { flex: 1, color: CAMPUS_COLORS.text, fontSize: 13, lineHeight: 19 },
  altEmphasis: { fontWeight: "800", color: CAMPUS_COLORS.primaryDark },
  freeBlock: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  freeBlockText: { color: CAMPUS_COLORS.text, fontSize: 13, fontWeight: "600", flex: 1 },
  expandRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  expandText: { color: CAMPUS_COLORS.subtext, fontSize: 12, fontWeight: "700" },
  emptyDay: {
    marginTop: 8,
    color: CAMPUS_COLORS.subtext,
    fontSize: 13,
    fontStyle: "italic",
  },
  dayList: { marginTop: 8, gap: 6 },
  daySlot: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: CAMPUS_COLORS.cardMuted || "#f1f5f9",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  daySlotEvent: {
    backgroundColor: "#fff1f2",
    borderColor: "#fecaca",
  },
  daySlotTime: {
    color: CAMPUS_COLORS.primaryDark,
    fontWeight: "800",
    fontSize: 12,
    width: 88,
  },
  daySlotTitle: { color: CAMPUS_COLORS.text, fontWeight: "700", fontSize: 13 },
  daySlotSub: { color: CAMPUS_COLORS.subtext, fontSize: 12, marginTop: 2 },
  empty: {
    textAlign: "center",
    color: CAMPUS_COLORS.subtext,
    marginTop: 40,
    paddingHorizontal: 24,
  },
});
