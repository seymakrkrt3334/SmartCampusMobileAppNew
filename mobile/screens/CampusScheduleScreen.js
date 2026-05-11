import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import CampusDecorBackground from "../components/CampusDecorBackground";
import CAMPUS_COLORS from "../constants/campusColors";
import { getAuthMe, getCampusSchedule } from "../services/campusApi";
import {
  WEEK_ORDER,
  getTodayTrDay,
  nowLineOffset,
  parseSlotRange,
  slotToLayout,
} from "../utils/scheduleDayUtils";

const GRID_HEIGHT = 520;
const DAY_START_H = 8;
const DAY_END_H = 20;
const HOUR_ROWS = Array.from({ length: DAY_END_H - DAY_START_H }, (_, i) => DAY_START_H + i);

function programSubtitle(user) {
  const pc = user?.programClass;
  if (!pc?.department) return null;
  const f = pc.department.faculty?.name;
  const d = pc.department.name;
  const y = pc.classYear;
  const total = pc.department.programDurationYears;
  return [f, d, `${y}. sınıf (${total} yıl)`].filter(Boolean).join(" · ");
}

function sortDayItems(items) {
  return [...(items || [])].sort(
    (a, b) =>
      (a.weekdayIndex ?? 99) - (b.weekdayIndex ?? 99) ||
      (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
      a.id - b.id
  );
}

function stripDaysFromSchedule(schedule) {
  const set = new Set((schedule || []).map((x) => x.day).filter(Boolean));
  const ordered = WEEK_ORDER.filter((d) => set.has(d));
  return ordered.length ? ordered : WEEK_ORDER.slice(0, 5);
}

export default function CampusScheduleScreen() {
  const insets = useSafeAreaInsets();
  const scrollBottomPad = Math.max(insets.bottom, 12) + 28;
  const [loading, setLoading] = React.useState(false);
  const [schedule, setSchedule] = React.useState([]);
  const [needsProgramAssignment, setNeedsProgramAssignment] = React.useState(false);
  const [profileLine, setProfileLine] = React.useState(null);
  const [selectedDay, setSelectedDay] = React.useState(getTodayTrDay);
  const [tick, setTick] = React.useState(0);

  const todayName = getTodayTrDay();

  React.useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60 * 1000);
    return () => clearInterval(id);
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      setLoading(true);
      Promise.all([getCampusSchedule(), getAuthMe().catch(() => null)])
        .then(([data, user]) => {
          const list = data.schedule || [];
          setSchedule(list);
          setNeedsProgramAssignment(Boolean(data.needsProgramAssignment));
          setProfileLine(programSubtitle(user));
          const strip = stripDaysFromSchedule(list);
          const today = getTodayTrDay();
          setSelectedDay((prev) => {
            if (strip.includes(prev)) return prev;
            if (strip.includes(today)) return today;
            return strip[0] ?? prev;
          });
        })
        .catch(() => {
          setSchedule([]);
          setNeedsProgramAssignment(false);
          setProfileLine(null);
        })
        .finally(() => setLoading(false));
    }, [])
  );

  const stripDays = React.useMemo(() => stripDaysFromSchedule(schedule), [schedule]);
  const dayItems = React.useMemo(
    () => sortDayItems((schedule || []).filter((x) => x.day === selectedDay)),
    [schedule, selectedDay]
  );

  const nowY = selectedDay === todayName ? nowLineOffset(GRID_HEIGHT) : null;
  void tick;

  const monthLine = React.useMemo(
    () =>
      new Date().toLocaleDateString("tr-TR", {
        month: "long",
        year: "numeric",
      }),
    []
  );

  if (loading) {
    return (
      <View style={styles.screenRoot}>
        <CampusDecorBackground />
        <View style={styles.center}>
          <ActivityIndicator color={CAMPUS_COLORS.primary} />
        </View>
      </View>
    );
  }

  const listHeader = (
    <View style={styles.headerBlock}>
      <Text style={styles.monthRow}>{monthLine}</Text>
      <Text style={styles.headerTitle}>Haftalık ders programı</Text>
      {profileLine ? <Text style={styles.headerSub}>{profileLine}</Text> : needsProgramAssignment ? (
        <Text style={styles.headerSub}>Sınıf bilgisi atanmadı.</Text>
      ) : null}
    </View>
  );

  if (!schedule.length) {
    return (
      <View style={styles.screenRoot}>
        <CampusDecorBackground />
        <ScrollView
          style={styles.container}
          contentContainerStyle={[styles.content, { paddingBottom: scrollBottomPad }]}
        >
          {listHeader}
          {needsProgramAssignment ? (
            <Text style={styles.hint}>
              Henüz sınıf / bölüm atamanız yapılmadı. Yönetim sizi fakülte–bölüm–sınıfınıza bağladığında programınız
              burada görünecek.
            </Text>
          ) : (
            <Text style={styles.hint}>Bu sınıf için henüz ders satırı eklenmemiş.</Text>
          )}
        </ScrollView>
      </View>
    );
  }

  const hasGridSlots = dayItems.some((it) => parseSlotRange(it.time));

  return (
    <View style={styles.screenRoot}>
      <CampusDecorBackground />
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: scrollBottomPad }]}
      >
      {listHeader}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dayStripScroll}>
        <View style={styles.dayStrip}>
          {stripDays.map((d) => {
            const active = d === selectedDay;
            const isToday = d === todayName;
            return (
              <Pressable
                key={d}
                onPress={() => setSelectedDay(d)}
                style={[styles.dayPill, active && styles.dayPillActive]}
              >
                {isToday ? <View style={styles.todayDot} /> : null}
                <Text style={[styles.dayPillText, active && styles.dayPillTextActive]}>{d.slice(0, 3)}</Text>
                <Text style={[styles.dayPillSub, active && styles.dayPillSubActive]}>{d}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {hasGridSlots ? (
        <View style={styles.gridWrap}>
          <View style={styles.timeCol}>
            {HOUR_ROWS.map((h) => (
              <View key={h} style={[styles.timeCell, { height: GRID_HEIGHT / HOUR_ROWS.length }]}>
                <Text style={styles.timeLabel}>
                  {String(h).padStart(2, "0")}:00
                </Text>
              </View>
            ))}
          </View>
          <View style={styles.gridMain}>
            <View style={[styles.gridCanvas, { height: GRID_HEIGHT }]}>
              {HOUR_ROWS.map((h) => (
                <View
                  key={h}
                  style={[
                    styles.gridHourLine,
                    { top: ((h - DAY_START_H) / (DAY_END_H - DAY_START_H)) * GRID_HEIGHT },
                  ]}
                />
              ))}
              {dayItems.map((item) => {
                const layout = slotToLayout(item.time, GRID_HEIGHT);
                if (!layout) return null;
                const lab = Boolean(item.isLab);
                const blockH = Math.max(layout.height, 88);
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.lessonBlock,
                      {
                        top: layout.top,
                        height: blockH,
                        backgroundColor: lab ? CAMPUS_COLORS.scheduleBlockLab : CAMPUS_COLORS.scheduleBlock,
                      },
                    ]}
                  >
                    {item.courseCode ? (
                      <Text style={styles.lessonCode} numberOfLines={1}>
                        {item.courseCode}
                        {lab ? " · LAB" : ""}
                      </Text>
                    ) : lab ? (
                      <Text style={styles.lessonCode} numberOfLines={1}>
                        LAB
                      </Text>
                    ) : null}
                    <Text style={styles.lessonTitle} numberOfLines={4}>
                      {item.course}
                    </Text>
                    <Text style={styles.lessonTime} numberOfLines={1}>
                      {item.time}
                    </Text>
                    <Text style={styles.lessonRoom} numberOfLines={2}>
                      {item.classroom}
                    </Text>
                    <Text style={styles.lessonInstr} numberOfLines={2}>
                      {item.instructor}
                    </Text>
                  </View>
                );
              })}
              {nowY != null ? (
                <View style={[styles.nowLine, { top: nowY }]}>
                  <View style={styles.nowLineKnob} />
                </View>
              ) : null}
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.fallback}>
          <Text style={styles.fallbackTitle}>Bu gün için saat bilgisi yok</Text>
          {dayItems.map((item) => (
            <View key={item.id} style={styles.fallbackRow}>
              <Text style={styles.fallbackCode}>{item.courseCode || "—"}</Text>
              <Text style={styles.fallbackCourse}>{item.course}</Text>
              <Text style={styles.fallbackMeta}>{item.time}</Text>
              <Text style={styles.fallbackMeta}>{item.classroom}</Text>
              <Text style={styles.fallbackMeta}>{item.instructor}</Text>
            </View>
          ))}
        </View>
      )}

    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  container: { flex: 1, backgroundColor: "transparent" },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "transparent" },
  headerBlock: { marginBottom: 12 },
  monthRow: { color: CAMPUS_COLORS.subtext, fontSize: 13, fontWeight: "600", marginBottom: 4 },
  headerTitle: { color: CAMPUS_COLORS.text, fontSize: 22, fontWeight: "800" },
  headerSub: { color: CAMPUS_COLORS.subtext, marginTop: 6, fontSize: 14, lineHeight: 20 },
  hint: { color: CAMPUS_COLORS.subtext, fontSize: 14, lineHeight: 20, paddingHorizontal: 2 },
  dayStripScroll: { marginBottom: 14, marginHorizontal: -4 },
  dayStrip: { flexDirection: "row", gap: 10, paddingVertical: 4 },
  dayPill: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: CAMPUS_COLORS.cardMuted,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    minWidth: 72,
    alignItems: "center",
  },
  dayPillActive: {
    backgroundColor: CAMPUS_COLORS.primarySoft,
    borderColor: CAMPUS_COLORS.primary,
  },
  todayDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: CAMPUS_COLORS.nowLine,
    marginBottom: 4,
  },
  dayPillText: { color: CAMPUS_COLORS.subtext, fontSize: 12, fontWeight: "700" },
  dayPillTextActive: { color: CAMPUS_COLORS.primary },
  dayPillSub: { color: CAMPUS_COLORS.subtext, fontSize: 11, marginTop: 2 },
  dayPillSubActive: { color: CAMPUS_COLORS.text },
  gridWrap: { flexDirection: "row", marginTop: 4 },
  timeCol: { width: 52, paddingRight: 4 },
  timeCell: { justifyContent: "flex-start" },
  timeLabel: { color: CAMPUS_COLORS.subtext, fontSize: 11, fontWeight: "600", marginTop: -6 },
  gridMain: { flex: 1 },
  gridCanvas: {
    position: "relative",
    borderRadius: 16,
    backgroundColor: CAMPUS_COLORS.card,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    overflow: "hidden",
  },
  gridHourLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: CAMPUS_COLORS.border,
    opacity: 0.55,
  },
  lessonBlock: {
    position: "absolute",
    left: 6,
    right: 6,
    borderRadius: 12,
    padding: 8,
    justifyContent: "flex-start",
  },
  lessonCode: { color: "#fff", fontWeight: "900", fontSize: 12, letterSpacing: 0.3 },
  lessonTitle: { color: "#fff", fontWeight: "700", fontSize: 11, marginTop: 4, lineHeight: 14 },
  lessonTime: { color: "rgba(255,255,255,0.92)", fontSize: 10, marginTop: 4, fontWeight: "700" },
  lessonRoom: { color: "rgba(255,255,255,0.85)", fontSize: 10, marginTop: 3, lineHeight: 13 },
  lessonInstr: { color: "rgba(255,255,255,0.78)", fontSize: 9, marginTop: 2, lineHeight: 12 },
  nowLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: CAMPUS_COLORS.nowLine,
    zIndex: 20,
    marginTop: -1,
  },
  nowLineKnob: {
    position: "absolute",
    left: 0,
    top: -4,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: CAMPUS_COLORS.nowLine,
  },
  fallback: {
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  fallbackTitle: { color: CAMPUS_COLORS.text, fontWeight: "800", marginBottom: 12 },
  fallbackRow: { marginBottom: 14, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: CAMPUS_COLORS.border },
  fallbackCode: { color: CAMPUS_COLORS.primary, fontWeight: "900", fontSize: 13, marginBottom: 4 },
  fallbackCourse: { color: CAMPUS_COLORS.text, fontWeight: "700" },
  fallbackMeta: { color: CAMPUS_COLORS.subtext, marginTop: 4, fontSize: 13 },
});
