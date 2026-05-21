import React from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as SecureStore from "expo-secure-store";
import CampusCard from "../components/CampusCard";
import CAMPUS_COLORS from "../constants/campusColors";
import { canManageCampusContent } from "../constants/campusPermissions";
import { goCampusClassrooms } from "../navigation/navigationHelpers";
import { WEEK_ORDER } from "../utils/scheduleDayUtils";
import { validateTimeSlot } from "../utils/scheduleValidation";
import {
  createCampusAnnouncement,
  createCampusEvent,
  createMakeupLesson,
  getAnnouncementAudienceOptions,
  getAuthMe,
  getAvailableClassrooms,
  getFacultyTeachingCourses,
} from "../services/campusApi";
import { safeGoBack } from "../navigation/stackHeaderOptions";

const TIME_PRESETS = ["09:00 - 09:50", "10:00 - 10:50", "11:00 - 11:50", "13:00 - 13:50", "14:00 - 14:50"];

function todayIsoDate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function weekdayFromIsoDate(isoDate) {
  const d = new Date(`${isoDate}T12:00:00`);
  if (!Number.isFinite(d.getTime())) return "Pazartesi";
  const TR = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
  return TR[d.getDay()];
}

function buildEventIso(dateIso, timeSlot) {
  const m = String(timeSlot || "").match(/(\d{1,2}):(\d{2})/);
  if (!m) return new Date(`${dateIso}T09:00:00`).toISOString();
  const hh = String(parseInt(m[1], 10)).padStart(2, "0");
  const mm = m[2];
  return new Date(`${dateIso}T${hh}:${mm}:00`).toISOString();
}

function buildMakeupAnnouncement({ courseName, dayOfWeek, timeSlot, classroom, instructorName, notes }) {
  return [
    "Telafi / ek ders duyurusu",
    "",
    `Ders: ${courseName}`,
    `Gün: ${dayOfWeek}`,
    `Saat: ${timeSlot}`,
    `Derslik: ${classroom}`,
    instructorName ? `Öğretim elemanı: ${instructorName}` : null,
    notes ? `\n${notes}` : null,
    "",
    "Lütfen belirtilen saat ve derslikte derse katılınız.",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildEventAnnouncement({ title, dateIso, timeSlot, classroom, description, instructorName }) {
  return [
    `Etkinlik: ${title}`,
    "",
    `Tarih: ${dateIso}`,
    `Saat: ${timeSlot}`,
    `Yer: ${classroom}`,
    instructorName ? `Düzenleyen: ${instructorName}` : null,
    description ? `\n${description}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

export default function FacultyPlanScreen({ navigation }) {
  const [mode, setMode] = React.useState("makeup");
  const [audienceClasses, setAudienceClasses] = React.useState([]);
  const [selectedClassId, setSelectedClassId] = React.useState(null);
  const [gatherNote, setGatherNote] = React.useState("");
  const [dateIso, setDateIso] = React.useState(todayIsoDate());
  const [dayOfWeek, setDayOfWeek] = React.useState(weekdayFromIsoDate(todayIsoDate()));
  const [timeSlot, setTimeSlot] = React.useState("09:00 - 09:50");
  const [courseName, setCourseName] = React.useState("");
  const [eventTitle, setEventTitle] = React.useState("");
  const [extraNotes, setExtraNotes] = React.useState("");
  const [selectedRoom, setSelectedRoom] = React.useState(null);
  const [freeRooms, setFreeRooms] = React.useState([]);
  const [busyRooms, setBusyRooms] = React.useState([]);
  const [loadingRooms, setLoadingRooms] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);
  const [instructorName, setInstructorName] = React.useState("");
  const [teachingCourses, setTeachingCourses] = React.useState([]);
  const [selectedCourse, setSelectedCourse] = React.useState(null);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      const role = await SecureStore.getItemAsync("userRole");
      if (!cancelled && !canManageCampusContent(role)) {
        safeGoBack(navigation);
      }
    })();
    getAuthMe()
      .then((u) => {
        if (u?.name) setInstructorName(u.name);
      })
      .catch(() => {});
    getAnnouncementAudienceOptions()
      .then((data) => {
        const list = data?.programClasses || data?.classes || [];
        setAudienceClasses(Array.isArray(list) ? list : []);
        if (list?.length === 1) setSelectedClassId(list[0].id);
      })
      .catch(() => {});
    getFacultyTeachingCourses()
      .then((data) => {
        const list = data?.courses || [];
        setTeachingCourses(list);
        if (list.length === 1) {
          setSelectedCourse(list[0]);
          setSelectedClassId(list[0].programClassId);
          if (list[0].defaultTimeSlot) setTimeSlot(list[0].defaultTimeSlot);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [navigation]);

  React.useEffect(() => {
    setDayOfWeek(weekdayFromIsoDate(dateIso));
  }, [dateIso]);

  const loadFreeRooms = async () => {
    const slotCheck = validateTimeSlot(timeSlot);
    if (!slotCheck.ok) {
      Alert.alert("Saat", slotCheck.message);
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso.trim())) {
      Alert.alert("Tarih", "Tarih YYYY-AA-GG formatında olmalı.");
      return;
    }

    setLoadingRooms(true);
    setSelectedRoom(null);
    try {
      const data = await getAvailableClassrooms({
        dayOfWeek,
        timeSlot: timeSlot.trim(),
        date: dateIso.trim(),
      });
      setFreeRooms(data.freeClassrooms || []);
      setBusyRooms(data.busyClassrooms || []);
      if (!(data.freeClassrooms || []).length) {
        Alert.alert(
          "Boş sınıf yok",
          "Bu gün ve saatte müsait derslik bulunamadı. Farklı bir saat deneyin veya dolu sınıfları inceleyin."
        );
      }
    } catch (e) {
      setFreeRooms([]);
      setBusyRooms([]);
      Alert.alert("Hata", e.response?.data?.message || "Boş sınıf listesi alınamadı.");
    } finally {
      setLoadingRooms(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedRoom) {
      Alert.alert("Derslik", "Önce boş sınıfları listeleyin ve bir derslik seçin.");
      return;
    }

    const slotCheck = validateTimeSlot(timeSlot);
    if (!slotCheck.ok) {
      Alert.alert("Saat", slotCheck.message);
      return;
    }

    if (mode === "makeup" && !selectedCourse && !courseName.trim()) {
      Alert.alert("Ders", "Verdiğiniz derslerden birini seçin veya ders adı girin.");
      return;
    }
    if (mode === "makeup" && !selectedClassId && selectedCourse) {
      setSelectedClassId(selectedCourse.programClassId);
    }
    if (mode === "event" && !eventTitle.trim()) {
      Alert.alert("Etkinlik", "Etkinlik başlığı girin.");
      return;
    }
    if (mode === "gather" && !selectedClassId) {
      Alert.alert("Sınıf", "Duyurunun gideceği sınıfı seçin.");
      return;
    }
    if (mode === "gather" && !selectedRoom) {
      Alert.alert("Derslik", "Toplanma için boş sınıf seçin.");
      return;
    }

    const classroom = selectedRoom;
    const title =
      mode === "makeup"
        ? `Telafi dersi: ${courseName.trim()}`
        : mode === "gather"
          ? `Toplantı: ${classroom}`
          : eventTitle.trim();
    const content =
      mode === "gather"
        ? [
            "Bu sınıfta toplanacağız",
            "",
            `Yer: ${classroom}`,
            `Gün: ${dayOfWeek}`,
            `Saat: ${timeSlot.trim()}`,
            gatherNote.trim() ? gatherNote.trim() : null,
          ]
            .filter(Boolean)
            .join("\n")
        : mode === "makeup"
        ? buildMakeupAnnouncement({
            courseName: courseName.trim(),
            dayOfWeek,
            timeSlot: timeSlot.trim(),
            classroom,
            instructorName,
            notes: extraNotes.trim(),
          })
        : buildEventAnnouncement({
            title: eventTitle.trim(),
            dateIso: dateIso.trim(),
            timeSlot: timeSlot.trim(),
            classroom,
            description: extraNotes.trim(),
            instructorName,
          });

    const finalCourseName = selectedCourse?.courseName || courseName.trim();
    const finalClassId = selectedClassId || selectedCourse?.programClassId;
    const finalCourseCode = selectedCourse?.courseCode || null;

    if (mode === "makeup" && !finalClassId) {
      Alert.alert("Sınıf", "Ek ders için hedef sınıf bulunamadı. Dersinizi listeden seçin.");
      return;
    }
    if (mode === "makeup" && !finalCourseName) {
      Alert.alert("Ders", "Ders adı gerekli.");
      return;
    }

    setPublishing(true);
    try {
      if (mode === "event") {
        await createCampusEvent({
          title: eventTitle.trim(),
          description: extraNotes.trim() || `${eventTitle.trim()} — ${classroom}`,
          location: classroom,
          category: "Etkinlik",
          date: buildEventIso(dateIso.trim(), timeSlot.trim()),
          timeSlot: timeSlot.trim(),
          dayOfWeek,
        });
      }

      if (mode === "makeup") {
        await createMakeupLesson({
          programClassId: finalClassId,
          courseName: finalCourseName,
          courseCode: finalCourseCode,
          dayOfWeek,
          timeSlot: timeSlot.trim(),
          classroom,
          sessionDate: dateIso.trim(),
          notes: extraNotes.trim(),
        });
      } else {
        await createCampusAnnouncement({
          title,
          content,
          category: mode === "gather" ? "Toplantı" : "Etkinlik",
          date: buildEventIso(dateIso.trim(), timeSlot.trim()),
          audienceScope: mode === "gather" ? "TARGETED" : "SCHOOL",
          programClassIds: mode === "gather" && selectedClassId ? [selectedClassId] : [],
        });
      }

      Alert.alert(
        "Yayınlandı",
        mode === "makeup"
          ? "Ek ders programa eklendi; öğrenciler program ve bildirimde görecek."
          : mode === "gather"
            ? "Seçtiğiniz sınıfa toplantı duyurusu gönderildi."
            : "Etkinlik ve öğrenci duyurusu yayınlandı."
      );
      safeGoBack(navigation);
    } catch (e) {
      Alert.alert("Hata", e.response?.data?.message || "Yayınlama başarısız.");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.lead}>
        Telafi veya ek ders, ya da etkinlik planlamadan önce boş derslikleri görün. Seçtiğiniz sınıf için
        öğrencilere otomatik duyuru hazırlanır.
      </Text>

      <View style={styles.modeRow}>
        <Pressable
          style={[styles.modeBtn, mode === "makeup" && styles.modeBtnOn]}
          onPress={() => setMode("makeup")}
        >
          <MaterialCommunityIcons
            name="calendar-sync"
            size={20}
            color={mode === "makeup" ? CAMPUS_COLORS.primaryDark : CAMPUS_COLORS.subtext}
          />
          <Text style={[styles.modeBtnText, mode === "makeup" && styles.modeBtnTextOn]}>Telafi / Ek ders</Text>
        </Pressable>
        <Pressable
          style={[styles.modeBtn, mode === "event" && styles.modeBtnOn]}
          onPress={() => setMode("event")}
        >
          <MaterialCommunityIcons
            name="party-popper"
            size={20}
            color={mode === "event" ? CAMPUS_COLORS.primaryDark : CAMPUS_COLORS.subtext}
          />
          <Text style={[styles.modeBtnText, mode === "event" && styles.modeBtnTextOn]}>Etkinlik</Text>
        </Pressable>
        <Pressable
          style={[styles.modeBtn, mode === "gather" && styles.modeBtnOn]}
          onPress={() => setMode("gather")}
        >
          <MaterialCommunityIcons
            name="account-group"
            size={20}
            color={mode === "gather" ? CAMPUS_COLORS.primaryDark : CAMPUS_COLORS.subtext}
          />
          <Text style={[styles.modeBtnText, mode === "gather" && styles.modeBtnTextOn]}>Toplantı</Text>
        </Pressable>
      </View>

      {mode === "gather" ? (
        <CampusCard>
          <Text style={styles.label}>Hedef sınıf</Text>
          <View style={styles.chipRow}>
            {audienceClasses.map((pc) => (
              <Pressable
                key={pc.id}
                style={[styles.chip, selectedClassId === pc.id && styles.chipOn]}
                onPress={() => setSelectedClassId(pc.id)}
              >
                <Text style={[styles.chipText, selectedClassId === pc.id && styles.chipTextOn]}>
                  {pc.label || `${pc.departmentName || ""} ${pc.classYear}. sınıf`}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.label}>Not (isteğe bağlı)</Text>
          <TextInput
            style={styles.input}
            value={gatherNote}
            onChangeText={setGatherNote}
            placeholder="Bu sınıfta toplanacağız..."
            placeholderTextColor={CAMPUS_COLORS.subtext}
            multiline
          />
        </CampusCard>
      ) : null}

      <CampusCard>
        <Text style={styles.label}>Tarih (YYYY-MM-DD)</Text>
        <TextInput
          style={styles.input}
          value={dateIso}
          onChangeText={setDateIso}
          placeholder="YYYY-AA-GG"
          placeholderTextColor={CAMPUS_COLORS.subtext}
          autoCapitalize="none"
        />
        <Text style={styles.hint}>Gün: {dayOfWeek}</Text>

        <Text style={styles.label}>Saat aralığı</Text>
        <TextInput
          style={styles.input}
          value={timeSlot}
          onChangeText={setTimeSlot}
          placeholder="09:00 - 10:50"
          placeholderTextColor={CAMPUS_COLORS.subtext}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.presetRow}>
          {TIME_PRESETS.map((p) => (
            <Pressable key={p} style={styles.presetChip} onPress={() => setTimeSlot(p)}>
              <Text style={styles.presetChipText}>{p}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.label}>Gün (telafi haftalık programa göre)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {WEEK_ORDER.map((d) => (
            <Pressable
              key={d}
              style={[styles.dayChip, dayOfWeek === d && styles.dayChipOn]}
              onPress={() => setDayOfWeek(d)}
            >
              <Text style={[styles.dayChipText, dayOfWeek === d && styles.dayChipTextOn]}>{d}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Pressable style={styles.searchBtn} onPress={loadFreeRooms} disabled={loadingRooms}>
          {loadingRooms ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <MaterialCommunityIcons name="door-open" size={20} color="#fff" />
              <Text style={styles.searchBtnText}>Boş sınıfları göster</Text>
            </>
          )}
        </Pressable>
      </CampusCard>

      {mode === "makeup" ? (
        <CampusCard>
          <Text style={styles.label}>Verdiğiniz ders (programınızdaki)</Text>
          {teachingCourses.length === 0 ? (
            <Text style={styles.muted}>Atandığınız sınıfta ders satırı yok; aşağıya manuel ders adı yazın.</Text>
          ) : (
            <View style={styles.chipRow}>
              {teachingCourses.map((c) => (
                <Pressable
                  key={c.id}
                  style={[styles.chip, selectedCourse?.id === c.id && styles.chipOn]}
                  onPress={() => {
                    setSelectedCourse(c);
                    setSelectedClassId(c.programClassId);
                    setCourseName(c.courseName);
                    if (c.defaultTimeSlot) setTimeSlot(c.defaultTimeSlot);
                    if (c.defaultDay) setDayOfWeek(c.defaultDay);
                  }}
                >
                  <Text style={[styles.chipText, selectedCourse?.id === c.id && styles.chipTextOn]}>
                    {c.courseName}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
          <Text style={styles.label}>Ders adı (manuel)</Text>
          <TextInput
            style={styles.input}
            value={courseName}
            onChangeText={setCourseName}
            placeholder="Listeden seçin veya yazın"
            placeholderTextColor={CAMPUS_COLORS.subtext}
          />
        </CampusCard>
      ) : (
        <CampusCard>
          <Text style={styles.label}>Etkinlik başlığı</Text>
          <TextInput
            style={styles.input}
            value={eventTitle}
            onChangeText={setEventTitle}
            placeholder="Seminer, proje sunumu…"
            placeholderTextColor={CAMPUS_COLORS.subtext}
          />
        </CampusCard>
      )}

      <Text style={styles.section}>Müsait derslikler ({freeRooms.length})</Text>
      {freeRooms.length === 0 && !loadingRooms ? (
        <Text style={styles.muted}>Liste için yukarıdan tarih/saat girip “Boş sınıfları göster”e basın.</Text>
      ) : null}
      {freeRooms.map((r) => (
        <Pressable
          key={r.name}
          style={[styles.roomRow, selectedRoom === r.name && styles.roomRowOn]}
          onPress={() => setSelectedRoom(r.name)}
        >
          <MaterialCommunityIcons
            name={selectedRoom === r.name ? "check-circle" : "circle-outline"}
            size={22}
            color={selectedRoom === r.name ? CAMPUS_COLORS.primaryDark : CAMPUS_COLORS.subtext}
          />
          <Text style={styles.roomName}>{r.name}</Text>
          <Text style={styles.freeTag}>Boş</Text>
        </Pressable>
      ))}

      {busyRooms.length > 0 ? (
        <>
          <Text style={styles.section}>Dolu derslikler ({busyRooms.length})</Text>
          {busyRooms.map((r) => (
            <View key={r.name} style={styles.busyRow}>
              <Text style={styles.roomName}>{r.name}</Text>
              <Text style={styles.busyMeta} numberOfLines={2}>
                {r.conflict?.kind === "event" ? "Etkinlik" : "Ders"}: {r.conflict?.title || "—"}
                {r.conflict?.timeSlot ? ` · ${r.conflict.timeSlot}` : ""}
              </Text>
            </View>
          ))}
        </>
      ) : null}

      <CampusCard>
        <Text style={styles.label}>Öğrencilere ek not (isteğe bağlı)</Text>
        <TextInput
          style={[styles.input, styles.textarea]}
          value={extraNotes}
          onChangeText={setExtraNotes}
          placeholder="Katılım, materyal, online bağlantı vb."
          placeholderTextColor={CAMPUS_COLORS.subtext}
          multiline
        />
        {selectedRoom ? (
          <Text style={styles.previewHint}>
            Seçili derslik: {selectedRoom}. Yayınla ile öğrenci duyurusu
            {mode === "event" ? " ve etkinlik takvimi" : ""} güncellenir.
          </Text>
        ) : null}
        <Pressable
          style={[styles.publishBtn, publishing && { opacity: 0.7 }]}
          onPress={handlePublish}
          disabled={publishing}
        >
          <Text style={styles.publishBtnText}>
            {publishing ? "Yayınlanıyor…" : "Duyuruyu öğrencilere yayınla"}
          </Text>
        </Pressable>
      </CampusCard>

      <Pressable style={styles.linkBtn} onPress={() => goCampusClassrooms(navigation)}>
        <Text style={styles.linkBtnText}>Bugünkü anlık derslik durumunu gör →</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  lead: { color: CAMPUS_COLORS.subtext, fontSize: 14, lineHeight: 20, marginBottom: 14 },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    backgroundColor: CAMPUS_COLORS.card,
  },
  chipOn: { borderColor: CAMPUS_COLORS.primaryDark, backgroundColor: CAMPUS_COLORS.softBlue },
  chipText: { fontSize: 12, color: CAMPUS_COLORS.text, fontWeight: "600" },
  chipTextOn: { color: CAMPUS_COLORS.primaryDark, fontWeight: "800" },
  modeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    backgroundColor: CAMPUS_COLORS.card,
  },
  modeBtnOn: { borderColor: CAMPUS_COLORS.primaryDark, backgroundColor: CAMPUS_COLORS.softBlue },
  modeBtnText: { fontWeight: "700", color: CAMPUS_COLORS.subtext, fontSize: 13 },
  modeBtnTextOn: { color: CAMPUS_COLORS.primaryDark },
  label: { fontSize: 12, fontWeight: "700", color: CAMPUS_COLORS.subtext, marginTop: 8, marginBottom: 6 },
  hint: { fontSize: 12, color: CAMPUS_COLORS.primaryDark, marginBottom: 4, fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: CAMPUS_COLORS.text,
    backgroundColor: CAMPUS_COLORS.card,
    marginBottom: 8,
  },
  textarea: { minHeight: 80, textAlignVertical: "top" },
  presetRow: { marginBottom: 8, maxHeight: 40 },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: CAMPUS_COLORS.cardMuted,
    marginRight: 8,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  presetChipText: { fontSize: 11, color: CAMPUS_COLORS.text, fontWeight: "600" },
  dayChip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    marginRight: 8,
    backgroundColor: CAMPUS_COLORS.card,
  },
  dayChipOn: { borderColor: CAMPUS_COLORS.primaryDark, backgroundColor: CAMPUS_COLORS.softBlue },
  dayChipText: { fontSize: 12, color: CAMPUS_COLORS.text },
  dayChipTextOn: { color: CAMPUS_COLORS.primaryDark, fontWeight: "700" },
  searchBtn: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: CAMPUS_COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
  },
  searchBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  section: { marginTop: 16, marginBottom: 8, fontWeight: "800", fontSize: 15, color: CAMPUS_COLORS.text },
  muted: { color: CAMPUS_COLORS.subtext, marginBottom: 8, fontSize: 13 },
  roomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    backgroundColor: CAMPUS_COLORS.card,
    marginBottom: 8,
  },
  roomRowOn: { borderColor: CAMPUS_COLORS.primaryDark, backgroundColor: CAMPUS_COLORS.softBlue },
  roomName: { flex: 1, fontWeight: "700", color: CAMPUS_COLORS.text, fontSize: 14 },
  freeTag: { color: "#15803d", fontWeight: "800", fontSize: 12 },
  busyRow: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: CAMPUS_COLORS.cardMuted,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    marginBottom: 8,
  },
  busyMeta: { marginTop: 4, fontSize: 12, color: CAMPUS_COLORS.subtext },
  previewHint: { fontSize: 12, color: CAMPUS_COLORS.primaryDark, marginBottom: 10, lineHeight: 18 },
  publishBtn: {
    backgroundColor: CAMPUS_COLORS.primaryDark,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  publishBtnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  linkBtn: { marginTop: 16, alignItems: "center" },
  linkBtnText: { color: CAMPUS_COLORS.primary, fontWeight: "700" },
});
