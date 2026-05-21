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
  parseSlotRange,
} from "../utils/scheduleDayUtils";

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
  return [...(items || [])].sort((a, b) => {
    const sa = parseSlotRange(a.time);
    const sb = parseSlotRange(b.time);
    if (sa && sb) return sa.start - sb.start;
    return (
      (a.weekdayIndex ?? 99) - (b.weekdayIndex ?? 99) ||
      (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
      a.id - b.id
    );
  });
}

function stripDaysFromSchedule(schedule) {
  const set = new Set((schedule || []).map((x) => x.day).filter(Boolean));
  const ordered = WEEK_ORDER.filter((d) => set.has(d));
  return ordered.length ? ordered : WEEK_ORDER.slice(0, 5);
}

function lessonTypeLabel(item) {
  if (item.isMakeup) return "Ek ders";
  if (item.isLab) return "Lab";
  return null;
}

function isLessonNow(item, isToday) {
  if (!isToday) return false;
  const slot = parseSlotRange(item.time);
  if (!slot) return false;
  const now = new Date();
  const m = now.getHours() * 60 + now.getMinutes();
  return m >= slot.start && m < slot.end;
}

function DayLessonRow({ item, showInstructor, isNow }) {
  const typeLabel = lessonTypeLabel(item);
  return (
    <View style={[styles.lessonRow, isNow && styles.lessonRowNow]}>
      <Text style={styles.lessonTime}>{item.time || "—"}</Text>
      <View style={styles.lessonBody}>
        <View style={styles.lessonTitleRow}>
          {item.courseCode ? (
            <Text style={styles.lessonCode}>{item.courseCode}</Text>
          ) : null}
          {typeLabel ? <Text style={styles.lessonType}>{typeLabel}</Text> : null}
          {isNow ? <Text style={styles.lessonNowBadge}>Şimdi</Text> : null}
        </View>
        <Text style={styles.lessonCourse}>{item.course}</Text>
        {item.programClassLabel ? (
          <Text style={styles.lessonMeta}>
            {item.facultyName ? `${item.facultyName} · ` : ""}
            {item.programClassLabel}
          </Text>
        ) : null}
        {item.classroom ? (
          <Text style={styles.lessonMeta}>Derslik: {item.classroom}</Text>
        ) : null}
        {showInstructor && item.instructor ? (
          <Text style={styles.lessonMeta}>Hoca: {item.instructor}</Text>
        ) : null}
      </View>
    </View>
  );
}

export default function CampusScheduleScreen() {
  const insets = useSafeAreaInsets();
  const scrollBottomPad = Math.max(insets.bottom, 12) + 28;
  const [loading, setLoading] = React.useState(false);
  const [schedule, setSchedule] = React.useState([]);
  const [needsProgramAssignment, setNeedsProgramAssignment] = React.useState(false);
  const [holiday, setHoliday] = React.useState(null);
  const [profileLine, setProfileLine] = React.useState(null);
  const [viewerRole, setViewerRole] = React.useState(null);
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
          setHoliday(data.isOfficialHoliday ? data.holiday : null);
          setViewerRole(user?.role || null);
          const fp = data.facultyProfile;
          if (user?.role === "FACULTY" && fp?.facultyName) {
            setProfileLine(
              [fp.facultyName, fp.departmentName, "Verdiğiniz dersler"].filter(Boolean).join(" · ")
            );
          } else {
            setProfileLine(programSubtitle(user));
          }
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

  void tick;

  const stripDays = React.useMemo(() => stripDaysFromSchedule(schedule), [schedule]);
  const dayItems = React.useMemo(
    () => sortDayItems((schedule || []).filter((x) => x.day === selectedDay)),
    [schedule, selectedDay]
  );
  const showInstructor = viewerRole !== "FACULTY";
  const isSelectedToday = selectedDay === todayName;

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
      {holiday ? (
        <View style={styles.holidayBox}>
          <Text style={styles.holidayText}>
            {holiday.message || `Bugün resmi bayramdır (${holiday.title}). Ders yapılmaz.`}
          </Text>
        </View>
      ) : null}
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
          {holiday ? (
            <Text style={styles.hint}>
              {holiday.message || `Bugün resmi bayramdır (${holiday.title}). Ders yapılmaz.`}
            </Text>
          ) : needsProgramAssignment ? (
            <Text style={styles.hint}>
              Henüz sınıf / bölüm atamanız yapılmadı. Yönetim sizi fakülte–bölüm–sınıfınıza bağladığında programınız
              burada görünecek.
            </Text>
          ) : viewerRole === "FACULTY" ? (
            <Text style={styles.hint}>
              Size atanmış ders bulunamadı. Backend’de: npm run seed-faculty-schedules
            </Text>
          ) : (
            <Text style={styles.hint}>Bu sınıf için henüz ders satırı eklenmemiş.</Text>
          )}
        </ScrollView>
      </View>
    );
  }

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

        <View style={styles.agendaCard}>
          {dayItems.length === 0 ? (
            <Text style={styles.emptyDay}>Bu gün için ders yok.</Text>
          ) : (
            dayItems.map((item, index) => (
              <DayLessonRow
                key={item.id}
                item={item}
                showInstructor={showInstructor}
                isNow={isLessonNow(item, isSelectedToday)}
              />
            ))
          )}
        </View>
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
  holidayBox: {
    marginTop: 10,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fcd34d",
    borderRadius: 12,
    padding: 12,
  },
  holidayText: { color: "#92400e", fontWeight: "700", fontSize: 14, lineHeight: 20 },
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
  agendaCard: {
    borderRadius: 16,
    backgroundColor: CAMPUS_COLORS.primarySoft,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    overflow: "hidden",
  },
  emptyDay: {
    padding: 20,
    textAlign: "center",
    color: CAMPUS_COLORS.subtext,
    fontSize: 14,
  },
  lessonRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: CAMPUS_COLORS.primarySoft,
  },
  lessonRowNow: {
    borderLeftWidth: 4,
    borderLeftColor: CAMPUS_COLORS.nowLine,
    paddingLeft: 12,
  },
  lessonTime: {
    width: 92,
    color: CAMPUS_COLORS.primaryDark,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 18,
    paddingRight: 8,
  },
  lessonBody: { flex: 1 },
  lessonTitleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  lessonCode: {
    color: CAMPUS_COLORS.primaryDark,
    fontWeight: "900",
    fontSize: 13,
  },
  lessonType: {
    color: CAMPUS_COLORS.primary,
    fontSize: 11,
    fontWeight: "700",
  },
  lessonNowBadge: {
    color: CAMPUS_COLORS.nowLine,
    fontSize: 11,
    fontWeight: "800",
  },
  lessonCourse: {
    color: CAMPUS_COLORS.text,
    fontWeight: "700",
    fontSize: 15,
    lineHeight: 21,
    marginBottom: 6,
  },
  lessonMeta: {
    color: CAMPUS_COLORS.subtext,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
  },
});
