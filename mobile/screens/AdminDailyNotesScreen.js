import React from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRoute } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CampusDecorBackground from "../components/CampusDecorBackground";
import Toast from "../components/Toast";
import CAMPUS_COLORS from "../constants/campusColors";
import {
  completeAdminNote,
  createAdminNote,
  deleteAdminNote,
  getAdminDailyNotes,
} from "../services/campusApi";
import { scheduleAdminNoteLocalNotification } from "../utils/adminNoteNotifications";

function formatWhen(iso) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleString("tr-TR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** TR: 21.05.2026 veya 2026-05-21 */
function parseDateInput(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;

  const dot = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (dot) {
    const day = Number(dot[1]);
    const month = Number(dot[2]);
    const year = Number(dot[3]);
    const d = new Date(year, month - 1, day);
    if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
      return d;
    }
    return null;
  }

  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    const day = Number(iso[3]);
    const d = new Date(year, month - 1, day);
    if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
      return d;
    }
    return null;
  }

  const fallback = new Date(s);
  return Number.isFinite(fallback.getTime()) ? fallback : null;
}

/** TR: 14:30 veya 14.30 */
function parseTimeInput(raw) {
  const s = String(raw || "").trim().replace(/\./g, ":");
  if (!s) return null;
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return { h, min };
}

function buildIsoFromInputs(dateStr, timeStr) {
  const datePart = parseDateInput(dateStr);
  const timePart = parseTimeInput(timeStr);
  if (!datePart || !timePart) return null;

  const combined = new Date(
    datePart.getFullYear(),
    datePart.getMonth(),
    datePart.getDate(),
    timePart.h,
    timePart.min,
    0,
    0
  );
  if (!Number.isFinite(combined.getTime())) return null;
  return combined.toISOString();
}

function defaultDateTimeFields() {
  const now = new Date();
  now.setMinutes(now.getMinutes() + 30);
  const pad = (n) => String(n).padStart(2, "0");
  const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return { dateStr, timeStr };
}

/** Tamamlandı / Tamamlanmadı / henüz zamanı gelmedi (Bekliyor) */
function getNoteStatus(note) {
  if (note.completedAt) {
    return { label: "Tamamlandı", tone: "done" };
  }
  const duePassed = new Date(note.scheduledAt).getTime() <= Date.now();
  if (note.notifiedAt || duePassed) {
    return { label: "Tamamlanmadı", tone: "open" };
  }
  return { label: "Bekliyor", tone: "waiting" };
}

function NoteStatusBadge({ note, alarm }) {
  const status = getNoteStatus(note);
  const toneStyle =
    status.tone === "done"
      ? styles.badgeDone
      : status.tone === "open"
        ? alarm
          ? styles.badgeAlarm
          : styles.badgeOpen
        : styles.badgeWaiting;
  const textStyle =
    status.tone === "done"
      ? styles.badgeTextDone
      : status.tone === "open"
        ? alarm
          ? styles.badgeTextAlarm
          : styles.badgeTextOpen
        : styles.badgeTextWaiting;
  return (
    <View style={[styles.statusBadge, toneStyle]}>
      {status.tone === "open" && alarm ? (
        <MaterialCommunityIcons name="bell-alert" size={14} color="#b91c1c" style={{ marginRight: 4 }} />
      ) : null}
      <Text style={[styles.statusBadgeText, textStyle]}>{status.label}</Text>
    </View>
  );
}

function IncompleteAlarmStrip({ title, onClose }) {
  return (
    <View style={styles.alarmStrip}>
      <MaterialCommunityIcons name="alert-octagon" size={26} color="#fff" />
      <View style={styles.alarmStripText}>
        <Text style={styles.alarmStripTitle}>Tamamlanmadı</Text>
        <Text style={styles.alarmStripSub} numberOfLines={2}>
          {title ? `“${title}” henüz yapılmadı.` : "Görev henüz tamamlanmadı."}
        </Text>
      </View>
      <Pressable onPress={onClose} hitSlop={12}>
        <MaterialCommunityIcons name="close" size={22} color="#fff" />
      </Pressable>
    </View>
  );
}

export default function AdminDailyNotesScreen() {
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const notificationPromptRef = React.useRef(false);
  const bottomPad = Math.max(insets.bottom, 12) + 16;
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [notes, setNotes] = React.useState([]);
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const defaults = React.useMemo(() => defaultDateTimeFields(), []);
  const [dateStr, setDateStr] = React.useState(defaults.dateStr);
  const [timeStr, setTimeStr] = React.useState(defaults.timeStr);
  /** Bildirimde “Tamamlanmadı” denince kırmızı alarm vurgusu */
  const [alarmNoteIds, setAlarmNoteIds] = React.useState(() => new Set());
  const [alarmBanner, setAlarmBanner] = React.useState(null);
  const [toast, setToast] = React.useState({ visible: false, message: "" });

  const load = React.useCallback(() => {
    setLoading(true);
    getAdminDailyNotes()
      .then((data) => setNotes(data.notes || []))
      .catch(() => setNotes([]))
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      load();
      return () => {
        notificationPromptRef.current = false;
      };
    }, [load])
  );

  const highlightNoteId = route.params?.noteId != null ? Number(route.params.noteId) : null;

  const onComplete = React.useCallback(
    async (id) => {
      try {
        await completeAdminNote(id);
        setAlarmNoteIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        setAlarmBanner((b) => (b?.noteId === id ? null : b));
        load();
      } catch {
        Alert.alert("Hata", "İşaretlenemedi.");
      }
    },
    [load]
  );

  const onMarkIncomplete = React.useCallback((note) => {
    if (!note?.id) return;
    setAlarmNoteIds((prev) => new Set(prev).add(note.id));
    setAlarmBanner({ noteId: note.id, title: note.title });
    setToast({ visible: true, message: "Tamamlanmadı — görev bekliyor" });
    setTimeout(() => setToast({ visible: false, message: "" }), 3200);
  }, []);

  React.useEffect(() => {
    if (!route.params?.fromNotification || !highlightNoteId || notificationPromptRef.current) {
      return;
    }
    const note = notes.find((n) => n.id === highlightNoteId);
    if (!note || note.completedAt) return;

    notificationPromptRef.current = true;
    Alert.alert(
      "Günlük not hatırlatması",
      `“${note.title}” görevini şimdi tamamladınız mı?`,
      [
        {
          text: "Tamamlanmadı",
          style: "destructive",
          onPress: () => onMarkIncomplete(note),
        },
        {
          text: "Tamamlandı",
          onPress: () => onComplete(highlightNoteId),
        },
      ]
    );
  }, [notes, route.params?.fromNotification, highlightNoteId, onComplete, onMarkIncomplete]);

  const onAdd = async () => {
    const scheduledAt = buildIsoFromInputs(dateStr, timeStr);
    if (!title.trim()) {
      Alert.alert("Eksik", "Ne yapacağınızı kısa bir başlıkla yazın.");
      return;
    }
    if (!scheduledAt) {
      const missingTitle = !title.trim();
      const missingDate = !parseDateInput(dateStr);
      const missingTime = !parseTimeInput(timeStr);
      let msg = "Tarih ve saati kontrol edin.\n\n";
      if (missingTitle) msg = "Önce ne yapacağınızı (başlık) yazın.\n\n";
      else if (missingDate && missingTime) {
        msg += "Tarih: 21.05.2026 veya 2026-05-21\nSaat: 14:30";
      } else if (missingDate) {
        msg += "Tarih örneği: 21.05.2026";
      } else if (missingTime) {
        msg += "Saat örneği: 14:30 (veya 14.30)";
      } else {
        msg += "Girilen tarih/saat geçersiz görünüyor.";
      }
      Alert.alert("Eksik", msg);
      return;
    }
    setSaving(true);
    try {
      const { note } = await createAdminNote({
        title: title.trim(),
        body: body.trim(),
        scheduledAt,
      });
      await scheduleAdminNoteLocalNotification(note).catch(() => {});
      setTitle("");
      setBody("");
      const d = defaultDateTimeFields();
      setDateStr(d.dateStr);
      setTimeStr(d.timeStr);
      load();
      Alert.alert("Tamam", "Not eklendi. Zamanı gelince bildirim alırsınız.");
    } catch (e) {
      Alert.alert("Hata", e?.response?.data?.message || e?.message || "Kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  };

  const onDelete = (id) => {
    Alert.alert("Sil", "Bu notu silmek istiyor musunuz?", [
      { text: "İptal", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteAdminNote(id);
            load();
          } catch {
            Alert.alert("Hata", "Silinemedi.");
          }
        },
      },
    ]);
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

  const sortedNotes = [...notes].sort((a, b) => {
    const aDone = a.completedAt ? 1 : 0;
    const bDone = b.completedAt ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    return new Date(a.scheduledAt) - new Date(b.scheduledAt);
  });
  const openCount = notes.filter((n) => !n.completedAt).length;
  const doneCount = notes.filter((n) => n.completedAt).length;

  const renderNoteCard = (item, { showActions }) => {
    const highlighted = highlightNoteId === item.id;
    const status = getNoteStatus(item);
    const isAlarm = !item.completedAt && alarmNoteIds.has(item.id);
    return (
      <View
        key={item.id}
        style={[
          styles.card,
          item.completedAt && styles.cardDone,
          highlighted && !isAlarm && styles.cardHighlight,
          isAlarm && styles.cardAlarm,
        ]}
      >
        {isAlarm ? (
          <View style={styles.cardAlarmRow}>
            <MaterialCommunityIcons name="bell-ring" size={18} color="#b91c1c" />
            <Text style={styles.cardAlarmText}>Tamamlanmadı — alarm</Text>
          </View>
        ) : null}
        <View style={styles.cardTopRow}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          <NoteStatusBadge note={item} alarm={isAlarm} />
        </View>
        {item.body ? <Text style={styles.cardBody}>{item.body}</Text> : null}
        <Text style={styles.cardWhen}>{formatWhen(item.scheduledAt)}</Text>
        {item.notifiedAt && !item.completedAt ? (
          <Text style={[styles.reminded, isAlarm && styles.remindedAlarm]}>
            {isAlarm
              ? "Tamamlanmadı olarak işaretlendi — görevi bitirdiğinizde Tamamlandı deyin."
              : "Bildirim gönderildi — henüz tamamlanmadı"}
          </Text>
        ) : null}
        {item.completedAt ? (
          <Text style={styles.completedHint}>
            Tamamlandı: {formatWhen(item.completedAt)}
          </Text>
        ) : null}
        {showActions && status.label === "Tamamlanmadı" ? (
          <View style={styles.cardActions}>
            <Pressable style={styles.incompleteBtn} onPress={() => onMarkIncomplete(item)}>
              <MaterialCommunityIcons name="bell-alert" size={18} color="#b91c1c" />
              <Text style={styles.incompleteBtnText}>Tamamlanmadı</Text>
            </Pressable>
            <Pressable style={styles.doneBtn} onPress={() => onComplete(item.id)}>
              <MaterialCommunityIcons name="check-circle" size={20} color="#166534" />
              <Text style={styles.doneBtnText}>Tamamlandı</Text>
            </Pressable>
            <Pressable onPress={() => onDelete(item.id)}>
              <MaterialCommunityIcons name="delete-outline" size={22} color={CAMPUS_COLORS.danger} />
            </Pressable>
          </View>
        ) : null}
        {showActions && status.label === "Bekliyor" ? (
          <View style={styles.cardActions}>
            <Pressable style={styles.doneBtn} onPress={() => onComplete(item.id)}>
              <MaterialCommunityIcons name="check" size={18} color="#166534" />
              <Text style={styles.doneBtnText}>Erken tamamla</Text>
            </Pressable>
            <Pressable onPress={() => onDelete(item.id)}>
              <MaterialCommunityIcons name="delete-outline" size={22} color={CAMPUS_COLORS.danger} />
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <CampusDecorBackground />
      {alarmBanner ? (
        <IncompleteAlarmStrip
          title={alarmBanner.title}
          onClose={() => setAlarmBanner(null)}
        />
      ) : null}
      <Toast visible={toast.visible} message={toast.message} type="error" />
      <FlatList
        contentContainerStyle={[styles.list, { paddingBottom: bottomPad }]}
        ListHeaderComponent={
          <View>
            <Text style={styles.lead}>
              Yapılacak işi ve saatini yazın. Zaman gelince uygulama içi bildirim (ve telefon izni varsa
              yerel hatırlatma) gelir.
            </Text>
            <View style={styles.form}>
              <Text style={styles.label}>Ne yapacaksınız?</Text>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder="Örn: Fakülte toplantısı"
                placeholderTextColor={CAMPUS_COLORS.subtext}
              />
              <Text style={styles.label}>Detay (isteğe bağlı)</Text>
              <TextInput
                style={[styles.input, styles.inputMulti]}
                value={body}
                onChangeText={setBody}
                placeholder="Kısa açıklama"
                placeholderTextColor={CAMPUS_COLORS.subtext}
                multiline
              />
              <Text style={styles.label}>Tarih</Text>
              <TextInput
                style={styles.input}
                value={dateStr}
                onChangeText={setDateStr}
                placeholder="21.05.2026"
                placeholderTextColor={CAMPUS_COLORS.subtext}
                keyboardType="numbers-and-punctuation"
              />
              <Text style={styles.hint}>Örnek: 21.05.2026 veya 2026-05-21</Text>
              <Text style={styles.label}>Saat</Text>
              <TextInput
                style={styles.input}
                value={timeStr}
                onChangeText={setTimeStr}
                placeholder="14:30"
                placeholderTextColor={CAMPUS_COLORS.subtext}
                keyboardType="numbers-and-punctuation"
              />
              <Text style={styles.hint}>Örnek: 14:30 (nokta da olur: 14.30)</Text>
              <Pressable style={styles.addBtn} onPress={onAdd} disabled={saving}>
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <MaterialCommunityIcons name="plus-circle" size={22} color="#fff" />
                    <Text style={styles.addBtnText}>Not ekle</Text>
                  </>
                )}
              </Pressable>
            </View>
            <Text style={styles.sectionTitle}>
              Tüm notlar — Tamamlanmadı: {openCount} · Tamamlandı: {doneCount}
            </Text>
          </View>
        }
        data={sortedNotes}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={<Text style={styles.empty}>Henüz not eklemediniz.</Text>}
        renderItem={({ item }) =>
          renderNoteCard(item, { showActions: !item.completedAt })
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { paddingHorizontal: 16, paddingTop: 12 },
  lead: { color: CAMPUS_COLORS.subtext, fontSize: 13, lineHeight: 18, marginBottom: 12 },
  form: {
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    marginBottom: 16,
  },
  label: { fontWeight: "700", color: CAMPUS_COLORS.text, marginBottom: 6, marginTop: 8 },
  hint: { fontSize: 12, color: CAMPUS_COLORS.subtext, marginBottom: 4, marginTop: -2 },
  input: {
    backgroundColor: CAMPUS_COLORS.background,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: CAMPUS_COLORS.text,
  },
  inputMulti: { minHeight: 72, textAlignVertical: "top" },
  addBtn: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: CAMPUS_COLORS.primary,
    paddingVertical: 12,
    borderRadius: 12,
  },
  addBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  sectionTitle: { fontWeight: "800", fontSize: 15, color: CAMPUS_COLORS.text, marginBottom: 8 },
  card: {
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  cardDone: { opacity: 0.85 },
  cardHighlight: {
    borderColor: CAMPUS_COLORS.primary,
    borderWidth: 2,
    backgroundColor: CAMPUS_COLORS.primarySoft,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeDone: { backgroundColor: "#dcfce7" },
  badgeOpen: { backgroundColor: "#ffedd5" },
  badgeAlarm: {
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
  },
  badgeWaiting: { backgroundColor: "#e2e8f0" },
  statusBadgeText: { fontSize: 11, fontWeight: "800" },
  badgeTextDone: { color: "#166534" },
  badgeTextOpen: { color: "#c2410c" },
  badgeTextAlarm: { color: "#b91c1c" },
  badgeTextWaiting: { color: "#475569" },
  alarmStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 16,
    marginTop: 10,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#dc2626",
    borderWidth: 2,
    borderColor: "#991b1b",
  },
  alarmStripText: { flex: 1 },
  alarmStripTitle: { color: "#fff", fontWeight: "900", fontSize: 16 },
  alarmStripSub: { color: "#fecaca", fontSize: 13, marginTop: 4, fontWeight: "600" },
  cardAlarm: {
    borderColor: "#ef4444",
    borderWidth: 2,
    backgroundColor: "#fff1f2",
  },
  cardAlarmRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
    backgroundColor: "#fee2e2",
    borderRadius: 8,
  },
  cardAlarmText: { color: "#b91c1c", fontWeight: "800", fontSize: 13 },
  reminded: {
    marginTop: 6,
    fontSize: 12,
    color: "#c2410c",
    fontWeight: "600",
  },
  remindedAlarm: { color: "#b91c1c", fontWeight: "700" },
  incompleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: "#fef2f2",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#fecaca",
  },
  incompleteBtnText: { color: "#b91c1c", fontWeight: "800", fontSize: 12 },
  completedHint: {
    marginTop: 6,
    fontSize: 12,
    color: "#166534",
    fontWeight: "600",
  },
  cardTitle: { fontWeight: "800", fontSize: 15, color: CAMPUS_COLORS.text, flex: 1 },
  cardBody: { color: CAMPUS_COLORS.subtext, marginTop: 4, fontSize: 13 },
  cardWhen: { color: CAMPUS_COLORS.primaryDark, marginTop: 8, fontWeight: "700", fontSize: 13 },
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 10,
  },
  doneBtn: { flexDirection: "row", alignItems: "center", gap: 6 },
  doneBtnText: { color: "#166534", fontWeight: "700", fontSize: 13 },
  empty: { color: CAMPUS_COLORS.subtext, textAlign: "center", marginVertical: 12 },
});
