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
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CampusCard from "../components/CampusCard";
import CampusDecorBackground from "../components/CampusDecorBackground";
import CAMPUS_COLORS from "../constants/campusColors";
import { goFacultyPlan } from "../navigation/navigationHelpers";
import { getCampusClassroomsStatus, markFacultyAlertRead } from "../services/campusApi";

function shortenClassroomLabel(name) {
  const text = String(name || "").trim();
  if (!text) return { primary: "?", secondary: "" };
  const parts = text.split(/\s+/);
  if (parts.length === 1) return { primary: parts[0], secondary: "" };
  const room = parts[parts.length - 1];
  const building = parts.slice(0, -1).join(" ");
  return { primary: room, secondary: building };
}

export default function CampusClassroomsScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 12) + 16;
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [lastSyncLabel, setLastSyncLabel] = React.useState("");
  const [searchText, setSearchText] = React.useState("");
  const [expanded, setExpanded] = React.useState({});
  const [loadError, setLoadError] = React.useState(null);
  const [data, setData] = React.useState({
    viewMode: "student",
    rooms: [],
    isOfficialHoliday: false,
    holiday: null,
    todayLabel: "",
    facultyAlerts: [],
    unreadAlertCount: 0,
    refreshIntervalSec: 60,
  });

  const [refreshIntervalSec, setRefreshIntervalSec] = React.useState(60);
  const fetchInFlightRef = React.useRef(false);

  const loadStatus = React.useCallback((silent = false) => {
    if (fetchInFlightRef.current && silent) return;
    fetchInFlightRef.current = true;
    if (silent) setRefreshing(true);
    else setLoading(true);
    getCampusClassroomsStatus()
      .then((payload) => {
        setLoadError(null);
        const sec = Number(payload?.refreshIntervalSec) || 60;
        setRefreshIntervalSec(sec);
        setData(payload);
        if (payload?.serverNowIso) {
          const t = new Date(payload.serverNowIso);
          setLastSyncLabel(
            t.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
          );
        }
      })
      .catch((err) => {
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          "Sınıflar yüklenemedi. Backend çalışıyor mu? Aynı Wi‑Fi ve mobile/.env IP kontrol edin.";
        setLoadError(msg);
      })
      .finally(() => {
        fetchInFlightRef.current = false;
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      loadStatus(false);
      const ms = Math.max(1, refreshIntervalSec) * 1000;
      const id = setInterval(() => loadStatus(true), ms);
      return () => clearInterval(id);
    }, [loadStatus, refreshIntervalSec])
  );

  const isAdminView = data.viewMode === "admin";
  const isFacultyView = data.viewMode === "faculty";
  const isHoliday = Boolean(data.isOfficialHoliday);

  const occupancyStats = React.useMemo(() => {
    if (isHoliday) return null;
    const rooms = data.rooms || [];
    const busy = rooms.filter((r) => r.computed?.status === "busy").length;
    const free = rooms.filter((r) => r.computed?.status !== "busy").length;
    return { busy, free, total: rooms.length };
  }, [data.rooms, isHoliday]);

  const filtered = React.useMemo(() => {
    const rooms = data.rooms || [];
    const q = searchText.trim().toLocaleLowerCase("tr");
    if (!q) return rooms;
    return rooms.filter((r) => {
      const hay = [r.name, r.faculty, r.department, r.building, r.room]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("tr");
      return hay.includes(q);
    });
  }, [data.rooms, searchText]);

  const toggleExpand = (name) => {
    setExpanded((p) => ({ ...p, [name]: !p[name] }));
  };

  const handleAlertPress = async (alert) => {
    try {
      await markFacultyAlertRead(alert.id);
    } catch {
      /* ignore */
    }
    goFacultyPlan(navigation);
  };

  const renderRoomCard = (item) => {
    const { primary, secondary } = shortenClassroomLabel(item.name);
    const isBusy = item.computed?.status === "busy";
    const current = item.computed?.current;
    const isEvent = current?.kind === "event";
    const isOpen = !!expanded[item.name];
    const systemLessons = item.lessonsToday || [];
    const myLessons = item.myLessonsToday || [];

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
            {item.floorLabel ? (
              <Text style={styles.muted}>{item.floorLabel}</Text>
            ) : null}
            {item.faculty ? <Text style={styles.muted}>{item.faculty}</Text> : null}
          </View>
          {!isHoliday ? (
            <View style={[styles.statusPill, isBusy ? styles.statusBusy : styles.statusFree]}>
              <View style={[styles.statusDot, isBusy ? styles.dotBusy : styles.dotFree]} />
              <Text style={[styles.statusText, isBusy ? styles.statusTextBusy : styles.statusTextFree]}>
                {isBusy ? "DOLU" : "BOŞ"}
              </Text>
            </View>
          ) : null}
        </View>

        {!isHoliday && item.statusLabel ? (
          <View style={[styles.statusBanner, isBusy ? styles.statusBannerBusy : styles.statusBannerFree]}>
            <Text style={[styles.statusBannerText, isBusy ? styles.statusBannerTextBusy : styles.statusBannerTextFree]}>
              {item.statusLabel}
            </Text>
          </View>
        ) : null}

        {!isHoliday && (item.hourlySlots || []).length > 0 ? (
          <View style={styles.timelineWrap}>
            <View style={styles.timelineTrack}>
              <View
                style={[
                  styles.timelineFill,
                  {
                    width: `${Math.round((item.timelineBusyRatio || 0) * 100)}%`,
                    backgroundColor: isBusy ? "#dc2626" : "#16a34a",
                  },
                ]}
              />
            </View>
            <Text style={styles.timelineCaption}>
              Bugünkü doluluk özeti (%{Math.round((item.timelineBusyRatio || 0) * 100)} dolu saat)
            </Text>
          </View>
        ) : null}

        {isAdminView && !isHoliday && (item.hourlySlots || []).length > 0 ? (
          <View style={styles.adminNowRow}>
            <MaterialCommunityIcons
              name={isBusy ? "door-closed-lock" : "door-open"}
              size={16}
              color={isBusy ? "#b91c1c" : "#166534"}
            />
            <Text style={styles.adminNowText}>
              {isBusy
                ? `Şu an dolu${current?.timeText ? ` · ${current.timeText}` : ""}`
                : item.freeWindowHint || "Şu an boş — ders programına göre"}
            </Text>
          </View>
        ) : null}

        {!isFacultyView && !isAdminView && item.hasMyLessonToday ? (
          <View style={styles.myLessonBadge}>
            <MaterialCommunityIcons name="book-open-variant" size={14} color={CAMPUS_COLORS.primaryDark} />
            <Text style={styles.myLessonBadgeText}>Bugün burada dersiniz var</Text>
          </View>
        ) : null}

        {current && !isHoliday ? (
          <View style={[styles.currentBlock, isEvent && styles.currentEvent]}>
            <Text style={styles.currentLabel}>Şu an</Text>
            <Text style={styles.currentTitle}>{current.title}</Text>
            <Text style={styles.currentMeta}>{current.timeText}</Text>
          </View>
        ) : null}

        {!isBusy && !isHoliday && item.freeWindowHint ? (
          <Text style={styles.freeHint}>{item.freeWindowHint}</Text>
        ) : null}

        {!isHoliday && systemLessons.length > 0 ? (
          <View style={styles.lessonList}>
            <Text style={styles.sectionMini}>Bugünkü dersler (sistem)</Text>
            {systemLessons.map((l) => (
              <View key={`sys-${l.id}`} style={styles.lessonRow}>
                <Text style={styles.lessonTime}>{l.timeSlot}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lessonTitle}>{l.courseName}</Text>
                  {l.courseCode ? <Text style={styles.lessonSub}>{l.courseCode}</Text> : null}
                  {l.classroom ? (
                    <Text style={styles.lessonSub}>Derslik: {l.classroom}</Text>
                  ) : null}
                  {l.instructor ? (
                    <Text style={styles.lessonSub}>Hoca: {l.instructor}</Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {!isFacultyView && !isAdminView && myLessons.length > 0 ? (
          <View style={styles.myLessonList}>
            <Text style={styles.sectionMini}>Sizin dersleriniz</Text>
            {myLessons.map((l) => (
              <View key={`my-${l.id}`} style={styles.lessonRow}>
                <Text style={styles.lessonTime}>{l.timeSlot}</Text>
                <Text style={styles.lessonTitle}>{l.courseName}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <Pressable onPress={() => toggleExpand(item.name)} style={styles.expandRow}>
          <MaterialCommunityIcons
            name={isOpen ? "chevron-up" : "chevron-down"}
            size={18}
            color={CAMPUS_COLORS.subtext}
          />
          <Text style={styles.expandText}>
            Saatlik doluluk ({(item.hourlySlots || []).length} saat)
          </Text>
        </Pressable>

        {isOpen ? (
          <View style={styles.dayList}>
            {(item.hourlySlots || []).map((slot) => (
              <View
                key={slot.hour}
                style={[
                  styles.hourRow,
                  slot.status === "busy" ? styles.hourBusy : styles.hourFree,
                ]}
              >
                <Text style={styles.hourLabel}>{slot.hour}</Text>
                <Text style={styles.hourStatus}>
                  {slot.status === "busy" ? slot.label : "Boş"}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </CampusCard>
    );
  };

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
      <View style={styles.summaryBar}>
        {isHoliday ? (
          <View style={styles.holidayBanner}>
            <MaterialCommunityIcons name="flag" size={20} color="#b45309" />
            <Text style={styles.holidayBannerText}>
              {data.holiday?.message || "Bugün resmi bayramdır. Ders yapılmaz."}
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.summaryDay}>
              {isAdminView ? data.scopeLabel || "Tüm kampüs" : data.todayLabel || "Bugün"}
              {occupancyStats
                ? ` · ${occupancyStats.busy} dolu / ${occupancyStats.free} boş`
                : ` · ${filtered.length} derslik`}
            </Text>
            <Text style={styles.liveHint}>
              {isAdminView
                ? "Ders programı + etkinliklerden canlı · üniversite geneli"
                : "Sistemden canlı"}
              {" · her "}
              {refreshIntervalSec} sn güncellenir
              {lastSyncLabel ? ` · son: ${lastSyncLabel}` : ""}
              {refreshing ? " · yenileniyor…" : ""}
            </Text>
          </>
        )}
      </View>

      {isFacultyView && !isAdminView && (data.facultyAlerts || []).length > 0 ? (
        <View style={styles.alertsWrap}>
          {(data.facultyAlerts || []).slice(0, 3).map((a) => (
            <Pressable key={a.id} style={styles.alertCard} onPress={() => handleAlertPress(a)}>
              <MaterialCommunityIcons name="bell-alert" size={20} color="#b91c1c" />
              <View style={{ flex: 1 }}>
                <Text style={styles.alertTitle}>{a.title}</Text>
                <Text style={styles.alertMsg} numberOfLines={3}>
                  {a.message}
                </Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={CAMPUS_COLORS.subtext} />
            </Pressable>
          ))}
        </View>
      ) : null}

      <TextInput
        style={styles.search}
        value={searchText}
        onChangeText={setSearchText}
        placeholder={isAdminView ? "Fakülte, bina veya sınıf ara..." : "Sınıf veya bina ara..."}
        placeholderTextColor={CAMPUS_COLORS.subtext}
      />
      <FlatList
        style={styles.list}
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
        data={filtered}
        keyExtractor={(item) => item.name}
        renderItem={({ item }) => renderRoomCard(item)}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {loadError
              ? loadError
              : searchText
                ? "Aramayla eşleşen sınıf bulunamadı."
                : isAdminView
                  ? "Kampüs derslik listesi boş. Backend’de npm run align-classrooms ve npm run db:seed çalıştırın."
                  : isFacultyView
                    ? "Fakültenize bağlı sınıf bulunamadı."
                    : "Fakültenize bağlı derslik listesi boş. Backend’de npm run align-classrooms veya npm run db:seed çalıştırın."}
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
  liveHint: {
    marginTop: 6,
    fontSize: 12,
    color: CAMPUS_COLORS.subtext,
    fontWeight: "600",
    lineHeight: 17,
  },
  myLessonBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: CAMPUS_COLORS.softBlue,
    alignSelf: "flex-start",
  },
  myLessonBadgeText: { fontSize: 12, fontWeight: "700", color: CAMPUS_COLORS.primaryDark },
  sectionMini: {
    fontSize: 12,
    fontWeight: "800",
    color: CAMPUS_COLORS.subtext,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  myLessonList: { marginTop: 10 },
  currentLabel: { fontSize: 11, fontWeight: "700", color: CAMPUS_COLORS.subtext, marginBottom: 2 },
  simBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.primary,
    backgroundColor: CAMPUS_COLORS.primarySoft,
    alignSelf: "flex-start",
  },
  simBtnText: { color: CAMPUS_COLORS.primaryDark, fontWeight: "700", fontSize: 13 },
  freeHint: {
    marginTop: 8,
    fontSize: 12,
    color: "#166534",
    fontWeight: "600",
    lineHeight: 17,
  },
  summaryHint: {
    color: CAMPUS_COLORS.subtext,
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
  holidayBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fcd34d",
    borderRadius: 12,
    padding: 12,
  },
  holidayBannerText: {
    flex: 1,
    color: "#92400e",
    fontWeight: "700",
    fontSize: 13,
    lineHeight: 18,
  },
  holidayRoom: {
    marginTop: 10,
    color: "#92400e",
    fontSize: 13,
    fontWeight: "600",
  },
  alertsWrap: { paddingHorizontal: 16, gap: 8, marginBottom: 4 },
  alertCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 12,
    padding: 12,
  },
  alertTitle: { color: "#991b1b", fontWeight: "800", fontSize: 13 },
  alertMsg: { color: CAMPUS_COLORS.text, fontSize: 12, marginTop: 4, lineHeight: 17 },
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
  statusBusy: { backgroundColor: "#fef2f2", borderColor: "#dc2626" },
  statusFree: { backgroundColor: "#ecfdf5", borderColor: "#16a34a" },
  statusBanner: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusBannerBusy: { backgroundColor: "#fef2f2", borderColor: "#dc2626" },
  statusBannerFree: { backgroundColor: "#f0fdf4", borderColor: "#16a34a" },
  statusBannerText: { fontSize: 14, fontWeight: "700", lineHeight: 20 },
  statusBannerTextBusy: { color: "#b91c1c" },
  statusBannerTextFree: { color: "#166534" },
  timelineWrap: { marginTop: 12 },
  timelineTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: CAMPUS_COLORS.border,
    overflow: "hidden",
  },
  timelineFill: { height: "100%", borderRadius: 4 },
  timelineCaption: { marginTop: 6, fontSize: 11, color: CAMPUS_COLORS.subtext, fontWeight: "600" },
  adminNowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  adminNowText: { flex: 1, fontSize: 12, fontWeight: "700", color: CAMPUS_COLORS.text, lineHeight: 17 },
  statusLesson: { backgroundColor: CAMPUS_COLORS.primarySoft, borderColor: CAMPUS_COLORS.border },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  dotBusy: { backgroundColor: "#dc2626" },
  dotFree: { backgroundColor: "#15803d" },
  statusText: { fontWeight: "800", fontSize: 12 },
  statusTextBusy: { color: "#b91c1c" },
  statusTextFree: { color: "#166534" },
  statusLessonText: { color: CAMPUS_COLORS.primaryDark, fontWeight: "800", fontSize: 11 },
  currentBlock: {
    marginTop: 12,
    backgroundColor: "#fff7ed",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#fed7aa",
  },
  currentEvent: { backgroundColor: "#fee2e2", borderColor: "#fecaca" },
  currentTitle: { color: CAMPUS_COLORS.text, fontWeight: "700", fontSize: 15 },
  currentMeta: { color: CAMPUS_COLORS.subtext, marginTop: 4, fontSize: 13 },
  expandRow: { marginTop: 12, flexDirection: "row", alignItems: "center", gap: 6 },
  expandText: { color: CAMPUS_COLORS.subtext, fontSize: 12, fontWeight: "700" },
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
  daySlotTime: { color: CAMPUS_COLORS.primaryDark, fontWeight: "800", fontSize: 12, width: 88 },
  daySlotTitle: { color: CAMPUS_COLORS.text, fontWeight: "700", fontSize: 13 },
  daySlotSub: { color: CAMPUS_COLORS.subtext, fontSize: 12, marginTop: 2 },
  hourRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  hourBusy: { backgroundColor: "#fef2f2", borderColor: "#fecaca" },
  hourFree: { backgroundColor: "#ecfdf5", borderColor: "#bbf7d0" },
  hourLabel: { fontWeight: "800", color: CAMPUS_COLORS.text, fontSize: 12 },
  hourStatus: { fontSize: 12, color: CAMPUS_COLORS.subtext, fontWeight: "600", flex: 1, textAlign: "right" },
  lessonList: { marginTop: 10, gap: 6 },
  lessonRow: {
    flexDirection: "row",
    gap: 10,
    padding: 10,
    backgroundColor: CAMPUS_COLORS.primarySoft,
    borderRadius: 10,
  },
  lessonTime: { fontWeight: "800", color: CAMPUS_COLORS.primaryDark, width: 100, fontSize: 12 },
  lessonTitle: { fontWeight: "700", color: CAMPUS_COLORS.text, fontSize: 14 },
  lessonSub: { color: CAMPUS_COLORS.subtext, fontSize: 12, marginTop: 2 },
  noLessonToday: { marginTop: 10, color: CAMPUS_COLORS.subtext, fontSize: 13 },
  eventBlock: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fff1f2",
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#fecaca",
  },
  eventText: { flex: 1, color: "#7c2d12", fontSize: 12, fontWeight: "600" },
  empty: {
    textAlign: "center",
    color: CAMPUS_COLORS.subtext,
    marginTop: 40,
    paddingHorizontal: 24,
  },
});
