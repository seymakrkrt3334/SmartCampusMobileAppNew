import React, { useEffect, useMemo, useState } from "react";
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
import * as SecureStore from "expo-secure-store";
import CampusDecorBackground from "../components/CampusDecorBackground";
import CAMPUS_COLORS from "../constants/campusColors";
import { canManageCampusContent } from "../constants/campusPermissions";
import {
  createCampusAnnouncement,
  getAnnouncementAudienceOptions,
} from "../services/campusApi";
import { safeGoBack } from "../navigation/stackHeaderOptions";

export default function CampusAddAnnouncementScreen({ navigation }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [content, setContent] = useState("");
  const [loadingOpts, setLoadingOpts] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [role, setRole] = useState("FACULTY");
  const [canSchoolWide, setCanSchoolWide] = useState(false);
  const [schoolWide, setSchoolWide] = useState(false);
  const [facultyCount, setFacultyCount] = useState(0);
  const [programClasses, setProgramClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedClassIds, setSelectedClassIds] = useState(new Set());
  const [selectedUserIds, setSelectedUserIds] = useState(new Set());
  const [studentQuery, setStudentQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const r = await SecureStore.getItemAsync("userRole");
      if (!canManageCampusContent(r)) {
        safeGoBack(navigation);
        return;
      }
      setRole(r || "FACULTY");
      try {
        const data = await getAnnouncementAudienceOptions();
        if (cancelled) return;
        setCanSchoolWide(!!data.canSchoolWide);
        setFacultyCount(data.facultyCount || 0);
        setProgramClasses(data.programClasses || []);
        setStudents(data.students || []);
        if (r === "ADMIN") {
          setSchoolWide(true);
        }
        if (r === "FACULTY" && (data.programClasses || []).length) {
          setSelectedClassIds(new Set(data.programClasses.map((p) => p.id)));
        }
      } catch {
        if (!cancelled) {
          Alert.alert("Hata", "Hedef kitle listesi yüklenemedi.");
        }
      } finally {
        if (!cancelled) setLoadingOpts(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigation]);

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students.slice(0, 80);
    return students
      .filter(
        (s) =>
          String(s.name || "").toLowerCase().includes(q) ||
          String(s.email || "").toLowerCase().includes(q) ||
          String(s.studentNumber || "").toLowerCase().includes(q)
      )
      .slice(0, 80);
  }, [students, studentQuery]);

  const toggleClass = (id) => {
    setSelectedClassIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleUser = (id) => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = async () => {
    if (!title.trim() || !content.trim()) {
      Alert.alert("Eksik", "Başlık ve içerik zorunludur.");
      return;
    }

    const programClassIds = [...selectedClassIds];
    const userIds = [...selectedUserIds];

    if (!schoolWide && programClassIds.length === 0 && userIds.length === 0) {
      Alert.alert(
        "Hedef kitle",
        role === "FACULTY"
          ? "En az bir sınıf veya öğrenci seçin."
          : "Hedefli duyuru için sınıf/öğrenci seçin veya okul genelini işaretleyin."
      );
      return;
    }

    try {
      setSubmitting(true);
      const res = await createCampusAnnouncement({
        title: title.trim(),
        content: content.trim(),
        category: category.trim() || "General",
        date: new Date().toISOString(),
        audienceScope: schoolWide ? "SCHOOL" : "TARGETED",
        programClassIds: schoolWide ? [] : programClassIds,
        userIds: schoolWide ? [] : userIds,
      });
      Alert.alert("Tamam", res?.message || "Duyuru yayınlandı.");
      safeGoBack(navigation);
    } catch (e) {
      Alert.alert("Hata", e.response?.data?.message || "Duyuru oluşturulamadı.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingOpts) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={CAMPUS_COLORS.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <CampusDecorBackground />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {role === "ADMIN" ? (
          <View style={styles.adminNote}>
            <Text style={styles.adminNoteTitle}>Önemli duyuru</Text>
            <Text style={styles.adminNoteText}>
              Yayınladığınızda tüm akademisyenlere
              {facultyCount > 0 ? ` (${facultyCount})` : ""} otomatik bildirim gider ve duyurular
              listesinde görürler.
            </Text>
          </View>
        ) : null}

        {canSchoolWide ? (
          <Pressable
            style={[styles.scopeRow, schoolWide && styles.scopeRowOn]}
            onPress={() => setSchoolWide((v) => !v)}
          >
            <Text style={[styles.scopeText, schoolWide && styles.scopeTextOn]}>
              Tüm okul görsün (öğrenciler de duyurular listesinde görür)
            </Text>
          </Pressable>
        ) : null}

        {!schoolWide ? (
          <>
            <Text style={styles.section}>Hedef sınıflar</Text>
            <View style={styles.chips}>
              {programClasses.map((pc) => (
                <Pressable
                  key={pc.id}
                  style={[styles.chip, selectedClassIds.has(pc.id) && styles.chipOn]}
                  onPress={() => toggleClass(pc.id)}
                >
                  <Text style={[styles.chipText, selectedClassIds.has(pc.id) && styles.chipTextOn]}>
                    {pc.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.section}>Belirli öğrenciler (isteğe bağlı)</Text>
            <TextInput
              style={styles.input}
              placeholder="Öğrenci ara (ad, e-posta, numara)"
              placeholderTextColor={CAMPUS_COLORS.subtext}
              value={studentQuery}
              onChangeText={setStudentQuery}
            />
            {filteredStudents.map((s) => (
              <Pressable
                key={s.id}
                style={[styles.studentRow, selectedUserIds.has(s.id) && styles.studentRowOn]}
                onPress={() => toggleUser(s.id)}
              >
                <Text style={styles.studentName}>{s.label || s.name}</Text>
              </Pressable>
            ))}
          </>
        ) : null}

        <Text style={styles.section}>Duyuru metni</Text>
        <TextInput
          style={styles.input}
          placeholder="Başlık"
          placeholderTextColor={CAMPUS_COLORS.subtext}
          value={title}
          onChangeText={setTitle}
        />
        <TextInput
          style={styles.input}
          placeholder="Kategori (örn. Akademik, Telafi)"
          placeholderTextColor={CAMPUS_COLORS.subtext}
          value={category}
          onChangeText={setCategory}
        />
        <TextInput
          style={[styles.input, styles.textarea]}
          placeholder="İçerik"
          placeholderTextColor={CAMPUS_COLORS.subtext}
          multiline
          value={content}
          onChangeText={setContent}
        />

        <Pressable
          style={[styles.button, submitting && { opacity: 0.7 }]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Duyuruyu Yayınla</Text>
          )}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scroll: { flex: 1, backgroundColor: "transparent" },
  container: { flexGrow: 1, padding: 16, paddingBottom: 32 },
  hero: { marginBottom: 14 },
  title: { color: CAMPUS_COLORS.text, fontSize: 24, fontWeight: "800" },
  sub: { color: CAMPUS_COLORS.subtext, marginTop: 6, lineHeight: 20 },
  section: { fontWeight: "800", color: CAMPUS_COLORS.text, marginTop: 12, marginBottom: 8 },
  scopeRow: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    backgroundColor: CAMPUS_COLORS.card,
    marginBottom: 8,
  },
  scopeRowOn: { borderColor: CAMPUS_COLORS.primaryDark, backgroundColor: CAMPUS_COLORS.softBlue },
  adminNote: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#FFF8E7",
    borderWidth: 1,
    borderColor: "#F5D78E",
    marginBottom: 10,
  },
  adminNoteTitle: { fontWeight: "800", color: "#8A6D1D", marginBottom: 4 },
  adminNoteText: { color: "#5C4A14", lineHeight: 20, fontSize: 13 },
  scopeText: { fontWeight: "700", color: CAMPUS_COLORS.subtext },
  scopeTextOn: { color: CAMPUS_COLORS.primaryDark },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    backgroundColor: CAMPUS_COLORS.card,
    maxWidth: "100%",
  },
  chipOn: { borderColor: CAMPUS_COLORS.primaryDark, backgroundColor: CAMPUS_COLORS.softBlue },
  chipText: { fontSize: 12, color: CAMPUS_COLORS.text },
  chipTextOn: { color: CAMPUS_COLORS.primaryDark, fontWeight: "700" },
  studentRow: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    marginBottom: 6,
    backgroundColor: CAMPUS_COLORS.card,
  },
  studentRowOn: { borderColor: CAMPUS_COLORS.primaryDark, backgroundColor: CAMPUS_COLORS.softBlue },
  studentName: { fontSize: 13, color: CAMPUS_COLORS.text },
  input: {
    backgroundColor: CAMPUS_COLORS.card,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    color: CAMPUS_COLORS.text,
    fontSize: 16,
  },
  textarea: { minHeight: 120, textAlignVertical: "top" },
  button: {
    backgroundColor: CAMPUS_COLORS.primary,
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 13,
    marginTop: 8,
  },
  buttonText: { color: "#fff", fontWeight: "700" },
});
