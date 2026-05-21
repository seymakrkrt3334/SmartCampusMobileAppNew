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
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CampusCard from "../components/CampusCard";
import CAMPUS_COLORS from "../constants/campusColors";
import {
  cancelScheduleEntry,
  createAcademicScheduleEntry,
  deleteAcademicScheduleEntry,
  getAcademicFaculties,
  getAcademicScheduleEntries,
  getAuthMe,
} from "../services/campusApi";
import { validateScheduleForm } from "../utils/scheduleValidation";

const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

function todayWeekdayIndex() {
  const js = new Date().getDay();
  return js === 0 ? 7 : js;
}

function sortEntries(rows) {
  return [...(rows || [])].sort(
    (a, b) =>
      (a.weekdayIndex ?? 99) - (b.weekdayIndex ?? 99) ||
      (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
      a.id - b.id
  );
}

export default function FacultyScheduleEditorScreen() {
  const insets = useSafeAreaInsets();
  const scrollBottomPad = Math.max(insets.bottom, 12) + 24;
  const [loadingTree, setLoadingTree] = React.useState(true);
  const [faculties, setFaculties] = React.useState([]);
  const [facultyId, setFacultyId] = React.useState(null);
  const [departmentId, setDepartmentId] = React.useState(null);
  const [programClassId, setProgramClassId] = React.useState(null);
  const [entries, setEntries] = React.useState([]);
  const [loadingEntries, setLoadingEntries] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [canEditSchedule, setCanEditSchedule] = React.useState(false);
  const [canDeleteSchedule, setCanDeleteSchedule] = React.useState(false);
  const [myRole, setMyRole] = React.useState(null);
  const todayIdx = todayWeekdayIndex();

  const [form, setForm] = React.useState({
    dayOfWeek: "Pazartesi",
    sortOrder: "1",
    lessonKind: "THEORY",
    timeSlot: "",
    courseCode: "",
    courseName: "",
    classroom: "",
    instructor: "",
  });

  const loadTree = React.useCallback(() => {
    setLoadingTree(true);
    getAcademicFaculties()
      .then(setFaculties)
      .catch(() => setFaculties([]))
      .finally(() => setLoadingTree(false));
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      loadTree();
      getAuthMe()
        .then((u) => {
          const isAdmin = u?.role === "ADMIN";
          const isFaculty = u?.role === "FACULTY";
          setMyRole(u?.role ?? null);
          setCanEditSchedule(isAdmin || isFaculty);
          setCanDeleteSchedule(isAdmin || isFaculty);
        })
        .catch(() => {
          setCanEditSchedule(false);
          setCanDeleteSchedule(false);
        });
    }, [loadTree])
  );

  const selectedFaculty = React.useMemo(
    () => faculties.find((f) => f.id === facultyId) || null,
    [faculties, facultyId]
  );
  const selectedDept = React.useMemo(
    () => selectedFaculty?.departments?.find((d) => d.id === departmentId) || null,
    [selectedFaculty, departmentId]
  );
  const selectedPc = React.useMemo(
    () => selectedDept?.programClasses?.find((p) => p.id === programClassId) || null,
    [selectedDept, programClassId]
  );

  const reloadEntries = React.useCallback(async () => {
    if (!programClassId) {
      setEntries([]);
      return;
    }
    setLoadingEntries(true);
    try {
      const list = await getAcademicScheduleEntries(programClassId);
      setEntries(sortEntries(list));
    } catch {
      setEntries([]);
      Alert.alert("Hata", "Ders listesi yüklenemedi. FACULTY hesabı ve API adresini kontrol edin.");
    } finally {
      setLoadingEntries(false);
    }
  }, [programClassId]);

  React.useEffect(() => {
    reloadEntries().catch(() => {});
  }, [reloadEntries]);

  const handleAdd = async () => {
    if (!canEditSchedule) {
      Alert.alert("Yetki", "Ders programı düzenlemek yalnızca yöneticiye açıktır.");
      return;
    }
    if (!programClassId) {
      Alert.alert("Seçim", "Önce fakülte, bölüm ve sınıf seçin.");
      return;
    }
    const formCheck = validateScheduleForm(form);
    if (!formCheck.ok) {
      Alert.alert("Geçersiz ders satırı", formCheck.message);
      return;
    }
    setSaving(true);
    try {
      await createAcademicScheduleEntry({
        programClassId,
        dayOfWeek: form.dayOfWeek,
        sortOrder: Number(form.sortOrder) || 0,
        lessonKind: form.lessonKind,
        timeSlot: form.timeSlot.trim(),
        courseCode: form.courseCode.trim() || undefined,
        courseName: form.courseName.trim(),
        classroom: form.classroom.trim(),
        instructor: form.instructor.trim(),
      });
      setForm((p) => ({
        ...p,
        timeSlot: "",
        courseCode: "",
        courseName: "",
        classroom: "",
        instructor: "",
        sortOrder: String((Number(p.sortOrder) || 0) + 1),
      }));
      await reloadEntries();
    } catch (e) {
      Alert.alert("Hata", e.response?.data?.message || "Kayıt eklenemedi.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelClass = (row) => {
    Alert.alert(
      "Dersi iptal et",
      `${row.courseName} (${row.timeSlot}) bugün iptal edilsin mi? Derslik boşalır ve sınıfa bildirim gider.`,
      [
        { text: "Vazgeç", style: "cancel" },
        {
          text: "Dersi İptal Et",
          style: "destructive",
          onPress: async () => {
            try {
              await cancelScheduleEntry(row.id);
              Alert.alert("Tamam", "Ders iptal edildi.");
              await reloadEntries();
            } catch (e) {
              Alert.alert("Hata", e.response?.data?.message || "İptal edilemedi.");
            }
          },
        },
      ]
    );
  };

  const handleDelete = (id) => {
    if (!canDeleteSchedule) {
      Alert.alert("Yetki", "Ders satırı silme yalnız yöneticiye açıktır.");
      return;
    }
    Alert.alert("Sil", "Bu ders satırını silmek istiyor musunuz?", [
      { text: "İptal", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteAcademicScheduleEntry(id);
            await reloadEntries();
          } catch (e) {
            Alert.alert("Hata", e.response?.data?.message || "Silinemedi.");
          }
        },
      },
    ]);
  };

  if (loadingTree) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={CAMPUS_COLORS.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: scrollBottomPad }]}>
      <Text style={styles.section}>Fakülte</Text>
      <View style={styles.chips}>
        {faculties.map((f) => (
          <Pressable
            key={f.id}
            onPress={() => {
              setFacultyId(f.id);
              setDepartmentId(null);
              setProgramClassId(null);
            }}
            style={[styles.chip, facultyId === f.id && styles.chipOn]}
          >
            <Text style={[styles.chipText, facultyId === f.id && styles.chipTextOn]}>{f.name}</Text>
          </Pressable>
        ))}
      </View>

      {selectedFaculty ? (
        <>
          <Text style={styles.section}>Bölüm</Text>
          <View style={styles.chips}>
            {(selectedFaculty.departments || []).map((d) => (
              <Pressable
                key={d.id}
                onPress={() => {
                  setDepartmentId(d.id);
                  setProgramClassId(null);
                }}
                style={[styles.chip, departmentId === d.id && styles.chipOn]}
              >
                <Text style={[styles.chipText, departmentId === d.id && styles.chipTextOn]}>{d.name}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      {selectedDept ? (
        <>
          <Text style={styles.section}>Sınıf</Text>
          <View style={styles.chips}>
            {(selectedDept.programClasses || []).map((pc) => (
              <Pressable
                key={pc.id}
                onPress={() => setProgramClassId(pc.id)}
                style={[styles.chip, programClassId === pc.id && styles.chipOn]}
              >
                <Text style={[styles.chipText, programClassId === pc.id && styles.chipTextOn]}>
                  {pc.classYear}. sınıf
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      {selectedPc ? (
        <Text style={styles.selectionSummary}>
          Seçili: {selectedFaculty?.name} · {selectedDept?.name} · {selectedPc.classYear}. sınıf
        </Text>
      ) : null}

      <Text style={styles.section}>Mevcut dersler</Text>
      {loadingEntries ? (
        <ActivityIndicator color={CAMPUS_COLORS.primary} style={{ marginVertical: 12 }} />
      ) : !programClassId ? (
        <Text style={styles.muted}>Sınıf seçince liste burada görünür.</Text>
      ) : entries.length === 0 ? (
        <Text style={styles.muted}>
          {canEditSchedule
            ? "Bu sınıf için henüz ders yok. Aşağıdan ekleyin."
            : "Bu sınıf için henüz ders satırı yok."}
        </Text>
      ) : (
        entries.map((row) => (
          <CampusCard key={row.id} style={row.lessonKind === "LAB" ? styles.labCard : undefined}>
            <View style={styles.rowTop}>
              <Text style={styles.courseTitle}>
                {row.courseCode ? (
                  <Text style={styles.courseCode}>{row.courseCode} · </Text>
                ) : null}
                {row.courseName}{" "}
                {row.lessonKind === "LAB" ? <Text style={styles.labTag}>LAB</Text> : null}
              </Text>
              {canDeleteSchedule ? (
                <Pressable onPress={() => handleDelete(row.id)} hitSlop={8}>
                  <MaterialCommunityIcons name="trash-can-outline" size={22} color="#b91c1c" />
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.meta}>
              {row.dayOfWeek} · {row.timeSlot} · sıra {row.sortOrder ?? 0}
            </Text>
            <Text style={styles.info}>{row.classroom}</Text>
            <Text style={styles.info}>{row.instructor}</Text>
            {row.cancelledAt ? (
              <Text style={styles.cancelledTag}>Bu ders iptal edildi</Text>
            ) : null}
            {myRole === "FACULTY" &&
            row.weekdayIndex === todayIdx &&
            !row.cancelledAt ? (
              <Pressable style={styles.cancelBtn} onPress={() => handleCancelClass(row)}>
                <MaterialCommunityIcons name="calendar-remove" size={18} color="#b91c1c" />
                <Text style={styles.cancelBtnText}>Dersi İptal Et</Text>
              </Pressable>
            ) : null}
          </CampusCard>
        ))
      )}

      {canEditSchedule ? <Text style={styles.section}>Yeni ders satırı</Text> : null}
      {canEditSchedule ? (
      <CampusCard>
        <Text style={styles.label}>Gün</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dayRow}>
          {DAYS.map((d) => (
            <Pressable
              key={d}
              onPress={() => setForm((p) => ({ ...p, dayOfWeek: d }))}
              style={[styles.dayChip, form.dayOfWeek === d && styles.dayChipOn]}
            >
              <Text style={[styles.dayChipText, form.dayOfWeek === d && styles.dayChipTextOn]}>{d}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.label}>Gün içi sıra</Text>
        <TextInput
          style={styles.input}
          keyboardType="number-pad"
          value={form.sortOrder}
          onChangeText={(t) => setForm((p) => ({ ...p, sortOrder: t }))}
        />

        <Text style={styles.label}>Tür</Text>
        <View style={styles.typeRow}>
          <Pressable
            style={[styles.typeBtn, form.lessonKind === "THEORY" && styles.typeBtnOn]}
            onPress={() => setForm((p) => ({ ...p, lessonKind: "THEORY" }))}
          >
            <Text style={styles.typeBtnText}>Teori</Text>
          </Pressable>
          <Pressable
            style={[styles.typeBtn, form.lessonKind === "LAB" && styles.typeBtnOn]}
            onPress={() => setForm((p) => ({ ...p, lessonKind: "LAB" }))}
          >
            <Text style={styles.typeBtnText}>Laboratuvar</Text>
          </Pressable>
        </View>

        <Text style={styles.label}>Saat</Text>
        <TextInput
          style={styles.input}
          placeholder="09:00 - 09:50 (08:00–22:00)"
          placeholderTextColor={CAMPUS_COLORS.subtext}
          value={form.timeSlot}
          onChangeText={(t) => setForm((p) => ({ ...p, timeSlot: t }))}
        />

        <Text style={styles.label}>Ders kodu (isteğe bağlı)</Text>
        <TextInput
          style={styles.input}
          placeholder="örn. YZM 201"
          placeholderTextColor={CAMPUS_COLORS.subtext}
          value={form.courseCode}
          onChangeText={(t) => setForm((p) => ({ ...p, courseCode: t }))}
        />

        <Text style={styles.label}>Ders adı</Text>
        <TextInput
          style={styles.input}
          placeholder="Ders adı"
          placeholderTextColor={CAMPUS_COLORS.subtext}
          value={form.courseName}
          onChangeText={(t) => setForm((p) => ({ ...p, courseName: t }))}
        />

        <Text style={styles.label}>Derslik</Text>
        <TextInput
          style={styles.input}
          placeholder="Salon"
          placeholderTextColor={CAMPUS_COLORS.subtext}
          value={form.classroom}
          onChangeText={(t) => setForm((p) => ({ ...p, classroom: t }))}
        />

        <Text style={styles.label}>Öğretim elemanı</Text>
        <TextInput
          style={styles.input}
          placeholder="Ad soyad"
          placeholderTextColor={CAMPUS_COLORS.subtext}
          value={form.instructor}
          onChangeText={(t) => setForm((p) => ({ ...p, instructor: t }))}
        />

        <Pressable
          style={[styles.saveBtn, saving && { opacity: 0.7 }]}
          onPress={handleAdd}
          disabled={saving}
        >
          <Text style={styles.saveBtnText}>{saving ? "Kaydediliyor…" : "Ders ekle"}</Text>
        </Pressable>
      </CampusCard>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  bannerOk: {
    backgroundColor: CAMPUS_COLORS.softBlue,
    borderRadius: 12,
    padding: 12,
    color: CAMPUS_COLORS.primaryDark,
    fontWeight: "700",
    fontSize: 13,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  bannerRo: {
    backgroundColor: CAMPUS_COLORS.cardMuted,
    borderRadius: 12,
    padding: 12,
    color: CAMPUS_COLORS.text,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  lead: { color: CAMPUS_COLORS.subtext, fontSize: 14, lineHeight: 20, marginBottom: 16 },
  section: { color: CAMPUS_COLORS.text, fontWeight: "800", fontSize: 15, marginTop: 12, marginBottom: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    backgroundColor: CAMPUS_COLORS.card,
  },
  chipOn: { borderColor: CAMPUS_COLORS.primaryDark, backgroundColor: CAMPUS_COLORS.softBlue },
  chipText: { color: CAMPUS_COLORS.text, fontSize: 13, fontWeight: "600" },
  chipTextOn: { color: CAMPUS_COLORS.primaryDark },
  selectionSummary: {
    marginTop: 10,
    color: CAMPUS_COLORS.primaryDark,
    fontWeight: "700",
    fontSize: 13,
  },
  muted: { color: CAMPUS_COLORS.subtext, marginBottom: 8 },
  rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  courseTitle: { flex: 1, color: CAMPUS_COLORS.text, fontSize: 16, fontWeight: "700" },
  courseCode: { color: CAMPUS_COLORS.primary, fontWeight: "900" },
  labTag: { color: "#5b21b6", fontWeight: "800", fontSize: 13 },
  labCard: { borderColor: "#c4b5fd", borderWidth: 1 },
  meta: { color: CAMPUS_COLORS.subtext, marginTop: 4 },
  info: { color: CAMPUS_COLORS.text, marginTop: 2 },
  label: { color: CAMPUS_COLORS.subtext, fontSize: 12, marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: CAMPUS_COLORS.text,
    backgroundColor: CAMPUS_COLORS.card,
  },
  dayRow: { flexGrow: 0, marginBottom: 4 },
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
  dayChipText: { color: CAMPUS_COLORS.text, fontSize: 12, fontWeight: "600" },
  dayChipTextOn: { color: CAMPUS_COLORS.primaryDark },
  typeRow: { flexDirection: "row", gap: 10 },
  typeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    alignItems: "center",
    backgroundColor: CAMPUS_COLORS.card,
  },
  typeBtnOn: { borderColor: CAMPUS_COLORS.primaryDark, backgroundColor: CAMPUS_COLORS.softBlue },
  typeBtnText: { fontWeight: "700", color: CAMPUS_COLORS.text },
  cancelledTag: { marginTop: 8, color: "#b91c1c", fontWeight: "700", fontSize: 13 },
  cancelBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#fecaca",
    backgroundColor: "#fef2f2",
  },
  cancelBtnText: { color: "#b91c1c", fontWeight: "800", fontSize: 13 },
  saveBtn: {
    marginTop: 16,
    backgroundColor: CAMPUS_COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  saveBtnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
