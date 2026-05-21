import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as SecureStore from "expo-secure-store";
import { useFocusEffect } from "@react-navigation/native";
import Toast from "../components/Toast";
import CAMPUS_COLORS from "../constants/campusColors";
import {
  getAuthMe,
  getFeedbackRecipients,
  getMyFeedbacks,
  postFeedback,
  postFeedbackReply,
} from "../services/campusApi";
import { resetToLoginRoute } from "../navigation/rootNavigation";

function roleLabel(role) {
  if (role === "ADMIN") return "Yönetici";
  if (role === "FACULTY") return "Öğretim üyesi";
  if (role === "STUDENT") return "Öğrenci";
  return role || "";
}

export default function FeedbackScreen({ navigation }) {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [focusedField, setFocusedField] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [myFeedbacks, setMyFeedbacks] = useState([]);
  const [toast, setToast] = useState({ visible: false, message: "", type: "success" });
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const checkScale = useRef(new Animated.Value(0.75)).current;

  const [myId, setMyId] = useState(null);
  const [myRole, setMyRole] = useState(null);
  const [recipients, setRecipients] = useState([]);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [recipientLoading, setRecipientLoading] = useState(false);
  const [selectedRecipientId, setSelectedRecipientId] = useState(null);
  const [selectedRecipientTarget, setSelectedRecipientTarget] = useState(null);
  const [selectedRecipientLabel, setSelectedRecipientLabel] = useState("");
  const [manualRecipientLogin, setManualRecipientLogin] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);

  const [replyParent, setReplyParent] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [replySending, setReplySending] = useState(false);

  const showToast = (message, type = "success") => {
    setToast({ visible: true, message, type });
    setTimeout(() => {
      setToast({ visible: false, message: "", type: "success" });
    }, 2400);
  };

  const loadRecipients = useCallback(async (q) => {
    setRecipientLoading(true);
    try {
      const list = await getFeedbackRecipients(q);
      setRecipients(Array.isArray(list) ? list : []);
    } catch {
      setRecipients([]);
    } finally {
      setRecipientLoading(false);
    }
  }, []);

  const fetchThread = useCallback(async () => {
    const list = await getMyFeedbacks();
    setMyFeedbacks(Array.isArray(list) ? list : []);
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const me = await getAuthMe();
      setMyId(me?.id ?? null);
      setMyRole(me?.role ?? null);
    } catch {
      setMyId(null);
    }
    await fetchThread();
  }, [fetchThread]);

  useFocusEffect(
    useCallback(() => {
      bootstrap().catch(() => {});
    }, [bootstrap])
  );

  useEffect(() => {
    if (!pickerOpen) return undefined;
    const t = setTimeout(() => {
      loadRecipients(recipientSearch).catch(() => {});
    }, 280);
    return () => clearTimeout(t);
  }, [pickerOpen, recipientSearch, loadRecipients]);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable style={styles.headerLogout} onPress={handleLogout}>
          <Text style={styles.headerLogoutText}>Çıkış</Text>
        </Pressable>
      ),
    });
  }, [navigation]);

  const handleLogout = async () => {
    await SecureStore.deleteItemAsync("accessToken");
    await SecureStore.deleteItemAsync("userRole");
    resetToLoginRoute();
  };

  const handleSubmit = async () => {
    if (!title.trim() || !message.trim()) {
      showToast("Başlık ve mesaj yazın.", "error");
      return;
    }
    const hasBulkTarget = Boolean(selectedRecipientTarget);
    const hasPickerTarget =
      !hasBulkTarget &&
      Number.isInteger(Number(selectedRecipientId)) &&
      Number(selectedRecipientId) > 0;
    const hasManualTarget =
      !hasBulkTarget &&
      myRole !== "STUDENT" &&
      Boolean(String(manualRecipientLogin || "").trim());
    if (!hasBulkTarget && !hasPickerTarget && !hasManualTarget) {
      showToast("Alıcı seçin veya toplu gönderim seçeneğini kullanın.", "error");
      return;
    }

    const doSend = async () => {
      setLoading(true);
      const result = await postFeedback({
        title: title.trim(),
        message: message.trim(),
        recipientTarget: hasBulkTarget ? selectedRecipientTarget : undefined,
        recipientUserId: hasPickerTarget ? Number(selectedRecipientId) : undefined,
        recipientLogin: hasManualTarget ? String(manualRecipientLogin).trim() : undefined,
      });
      const msg = result?.message || (hasBulkTarget ? "Toplu mesaj gönderildi." : "Mesaj gönderildi.");
      showToast(msg, "success");
      setSelectedRecipientTarget(null);
      setSelectedRecipientId(null);
      setSelectedRecipientLabel("");
      setTitle("");
      setMessage("");
      setManualRecipientLogin("");
      await fetchThread();
      setShowSuccessModal(true);
      Animated.spring(checkScale, { toValue: 1, useNativeDriver: true }).start();
      setTimeout(() => setShowSuccessModal(false), 1800);
    };

    if (hasBulkTarget) {
      Alert.alert(
        "Toplu mesaj",
        `“${selectedRecipientLabel}” seçildi. Aynı mesaj listedeki herkese ayrı ayrı gönderilir. Devam?`,
        [
          { text: "İptal", style: "cancel" },
          { text: "Gönder", onPress: () => doSend().catch((e) => showToast(e?.response?.data?.message || e?.message || "Gönderilemedi.", "error")).finally(() => setLoading(false)) },
        ]
      );
      return;
    }

    try {
      await doSend();
    } catch (error) {
      showToast(
        error.response?.data?.message || error.message || "Gönderilemedi.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    try {
      setRefreshing(true);
      await fetchThread();
    } finally {
      setRefreshing(false);
    }
  };

  const openPicker = () => {
    setRecipientSearch("");
    setPickerOpen(true);
    loadRecipients("").catch(() => {});
  };

  const pickRecipient = (u) => {
    if (u.isBulk && u.bulkTarget) {
      setSelectedRecipientId(null);
      setSelectedRecipientTarget(u.bulkTarget);
      setSelectedRecipientLabel(u.name);
      setManualRecipientLogin("");
    } else {
      setSelectedRecipientTarget(null);
      setSelectedRecipientId(u.id);
      setSelectedRecipientLabel(`${u.name} (${roleLabel(u.role)})`);
      setManualRecipientLogin(u.email || u.studentNumber || "");
    }
    setPickerOpen(false);
  };

  const sendReply = async () => {
    if (!replyParent || !replyText.trim()) {
      showToast("Yanıt metnini yazın.", "error");
      return;
    }
    try {
      setReplySending(true);
      await postFeedbackReply({ parentId: replyParent.id, message: replyText.trim() });
      showToast("Yanıt gönderildi.", "success");
      setReplyParent(null);
      setReplyText("");
      await fetchThread();
    } catch (e) {
      showToast(e.response?.data?.message || e.message || "Yanıt gönderilemedi.", "error");
    } finally {
      setReplySending(false);
    }
  };

  const renderItem = ({ item }) => {
    const imSender = myId != null && item.userId === myId;
    const other = imSender ? item.recipient : item.user;
    const line = imSender
      ? `Sen → ${other ? `${other.name} (${roleLabel(other.role)})` : "—"}`
      : `${item.user?.name || "?"} → Sana`;
    const threadNote = item.parentId ? ` · Yanıt (#${item.threadRootId || item.parentId})` : "";
    const sentAt = item.createdAt
      ? new Date(item.createdAt).toLocaleString("tr-TR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : null;

    return (
      <View style={styles.feedbackItem}>
        <Text style={styles.feedbackRoute}>{line}{threadNote}</Text>
        <Text style={styles.feedbackTitle}>{item.title}</Text>
        <Text style={styles.feedbackMessage}>{item.message}</Text>
        {sentAt ? <Text style={styles.feedbackTime}>Gönderim: {sentAt}</Text> : null}
        <Text style={styles.feedbackStatus}>{item.status}</Text>
        <Pressable style={styles.replyBtn} onPress={() => setReplyParent(item)}>
          <Text style={styles.replyBtnText}>Yanıtla</Text>
        </Pressable>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <FlatList
        data={myFeedbacks}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CAMPUS_COLORS.primary} />}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>Henüz mesaj yok. Aşağıdan yeni mesaj gönderebilirsin.</Text>
          </View>
        }
        ListHeaderComponent={
          <>
          <View style={styles.card}>
            <Text style={styles.title}>Mesaj / geri bildirim</Text>
            <Text style={styles.subtitle}>
              {myRole === "STUDENT"
                ? "Yalnızca ders programınızdaki öğretim üyelerine mesaj gönderebilirsiniz. Yöneticiye mesaj kapalıdır."
                : myRole === "FACULTY"
                  ? "Öğrencilerinize toplu veya tek tek yazabilir; yönetime de mesaj gönderebilirsiniz. “Tüm öğrencilerim” sınıflarınızdaki herkese gider."
                  : "Öğrenci veya öğretim üyesine tek tek ya da “Tüm öğrenciler / Tüm akademisyenler” ile toplu mesaj gönderebilirsiniz."}
            </Text>

            <Text style={styles.fieldLabel}>Kime</Text>
            <Pressable style={styles.recipientPick} onPress={openPicker}>
              <Text
                style={
                  selectedRecipientId || selectedRecipientTarget
                    ? styles.recipientPickText
                    : styles.recipientPickPlaceholder
                }
              >
                {selectedRecipientId || selectedRecipientTarget
                  ? selectedRecipientLabel
                  : "Alıcı seçmek için dokun…"}
              </Text>
            </Pressable>
            <TextInput
              style={styles.input}
              placeholder={
                myRole === "STUDENT"
                  ? "Manuel giriş kapalı — listeden seçin"
                  : "veya e-posta / öğrenci no / tam isim yaz"
              }
              placeholderTextColor={CAMPUS_COLORS.subtext}
              value={manualRecipientLogin}
              onChangeText={setManualRecipientLogin}
              autoCapitalize="none"
              autoCorrect={false}
              editable={myRole !== "STUDENT"}
            />

            <TextInput
              style={[styles.input, focusedField === "title" && styles.inputFocused]}
              placeholder="Konu başlığı"
              placeholderTextColor={CAMPUS_COLORS.subtext}
              value={title}
              onChangeText={setTitle}
              onFocus={() => setFocusedField("title")}
              onBlur={() => setFocusedField(null)}
            />

            <TextInput
              style={[styles.input, styles.messageInput, focusedField === "message" && styles.inputFocused]}
              placeholder="Mesajın"
              placeholderTextColor={CAMPUS_COLORS.subtext}
              multiline
              textAlignVertical="top"
              value={message}
              onChangeText={setMessage}
              onFocus={() => setFocusedField("message")}
              onBlur={() => setFocusedField(null)}
            />

            <Pressable
              style={({ pressed }) => [
                styles.button,
                pressed && styles.buttonPressed,
                loading && styles.buttonDisabled,
              ]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Gönder</Text>
              )}
            </Pressable>
          </View>
          </>
        }
      />

      <Modal visible={pickerOpen} animationType="slide" transparent onRequestClose={() => setPickerOpen(false)}>
        <View style={styles.pickerRoot}>
        <Pressable style={styles.modalBackdrop} onPress={() => setPickerOpen(false)} />
        <View style={styles.pickerSheet}>
          <Text style={styles.pickerTitle}>Alıcı seç</Text>
          <TextInput
            style={styles.pickerSearch}
            placeholder="İsim, e-posta veya öğrenci no ara…"
            placeholderTextColor={CAMPUS_COLORS.subtext}
            value={recipientSearch}
            onChangeText={setRecipientSearch}
          />
          {recipientLoading ? (
            <ActivityIndicator style={{ marginVertical: 16 }} color={CAMPUS_COLORS.primary} />
          ) : (
            <FlatList
              data={recipients}
              keyExtractor={(u) => String(u.id)}
              style={{ maxHeight: 360 }}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Pressable
                  style={[styles.pickerRow, item.isBulk && styles.pickerRowBulk]}
                  onPress={() => pickRecipient(item)}
                >
                  <Text style={[styles.pickerName, item.isBulk && styles.pickerNameBulk]}>{item.name}</Text>
                  <Text style={styles.pickerMeta}>
                    {item.isBulk
                      ? "Toplu gönderim — her alıcıya ayrı mesaj"
                      : `${roleLabel(item.role)} · ${item.email || ""}${item.studentNumber ? ` · ${item.studentNumber}` : ""}`}
                  </Text>
                </Pressable>
              )}
              ListEmptyComponent={<Text style={styles.pickerEmpty}>Sonuç yok.</Text>}
            />
          )}
          <Pressable style={styles.pickerClose} onPress={() => setPickerOpen(false)}>
            <Text style={styles.pickerCloseText}>Kapat</Text>
          </Pressable>
        </View>
        </View>
      </Modal>

      <Modal visible={!!replyParent} animationType="fade" transparent onRequestClose={() => setReplyParent(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.replyCard}>
            <Text style={styles.replyTitle}>Yanıt</Text>
            {replyParent ? (
              <Text style={styles.replyCtx} numberOfLines={3}>
                {replyParent.title}: {replyParent.message}
              </Text>
            ) : null}
            <TextInput
              style={styles.replyInput}
              placeholder="Yanıtını yaz…"
              placeholderTextColor={CAMPUS_COLORS.subtext}
              multiline
              value={replyText}
              onChangeText={setReplyText}
            />
            <View style={styles.replyActions}>
              <Pressable style={styles.replyCancel} onPress={() => { setReplyParent(null); setReplyText(""); }}>
                <Text style={styles.replyCancelText}>Vazgeç</Text>
              </Pressable>
              <Pressable
                style={[styles.replySend, replySending && { opacity: 0.6 }]}
                onPress={sendReply}
                disabled={replySending}
              >
                {replySending ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.replySendText}>Gönder</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={showSuccessModal} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Animated.Text style={[styles.checkmark, { transform: [{ scale: checkScale }] }]}>✓</Animated.Text>
            <Text style={styles.modalTitle}>Gönderildi</Text>
            <Text style={styles.modalSubtitle}>Liste güncellendi.</Text>
          </View>
        </View>
      </Modal>
      <Toast visible={toast.visible} message={toast.message} type={toast.type} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  scroll: { padding: 20, paddingBottom: 120 },
  card: {
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 16,
    padding: 22,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    marginBottom: 16,
  },
  title: { fontSize: 22, fontWeight: "800", color: CAMPUS_COLORS.text },
  subtitle: { marginTop: 8, marginBottom: 16, fontSize: 13, color: CAMPUS_COLORS.subtext, lineHeight: 19 },
  fieldLabel: { fontSize: 12, fontWeight: "700", color: CAMPUS_COLORS.subtext, marginBottom: 6 },
  recipientPick: {
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 14,
    backgroundColor: CAMPUS_COLORS.cardMuted,
  },
  recipientPickText: { fontSize: 15, color: CAMPUS_COLORS.text, fontWeight: "600" },
  recipientPickPlaceholder: { fontSize: 15, color: CAMPUS_COLORS.subtext },
  input: {
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
    backgroundColor: CAMPUS_COLORS.card,
    color: CAMPUS_COLORS.text,
    height: 50,
    fontSize: 15,
  },
  messageInput: { height: 120, paddingTop: 12, textAlignVertical: "top" },
  inputFocused: { borderColor: CAMPUS_COLORS.primary },
  button: {
    marginTop: 8,
    height: 50,
    borderRadius: 12,
    backgroundColor: CAMPUS_COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  buttonPressed: { opacity: 0.9 },
  buttonDisabled: { opacity: 0.55 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  emptyState: { paddingVertical: 20, paddingHorizontal: 8 },
  emptyText: { fontSize: 14, color: CAMPUS_COLORS.subtext, textAlign: "center", lineHeight: 20 },
  feedbackItem: {
    backgroundColor: CAMPUS_COLORS.card,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  feedbackRoute: { fontSize: 12, fontWeight: "700", color: CAMPUS_COLORS.primary, marginBottom: 6 },
  feedbackTitle: { color: CAMPUS_COLORS.text, fontSize: 15, fontWeight: "700" },
  feedbackMessage: { marginTop: 6, color: CAMPUS_COLORS.subtext, fontSize: 14, lineHeight: 20 },
  feedbackTime: { marginTop: 6, color: CAMPUS_COLORS.subtext, fontSize: 12, fontWeight: "600" },
  feedbackStatus: { marginTop: 8, color: CAMPUS_COLORS.primaryDark, fontSize: 12, fontWeight: "600" },
  replyBtn: {
    alignSelf: "flex-start",
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: CAMPUS_COLORS.primarySoft,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  replyBtnText: { color: CAMPUS_COLORS.primary, fontWeight: "800", fontSize: 13 },
  headerLogout: { marginRight: 12 },
  headerLogoutText: { color: CAMPUS_COLORS.primaryDark, fontSize: 14, fontWeight: "600" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.2)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 320,
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 14,
    padding: 22,
    alignItems: "center",
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  checkmark: { color: CAMPUS_COLORS.success, fontSize: 32, fontWeight: "700", marginBottom: 8 },
  modalTitle: { color: CAMPUS_COLORS.text, fontSize: 18, fontWeight: "800" },
  modalSubtitle: { marginTop: 6, color: CAMPUS_COLORS.subtext, fontSize: 14 },
  pickerRoot: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.35)" },
  pickerSheet: {
    left: 0,
    right: 0,
    backgroundColor: CAMPUS_COLORS.card,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 16,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    maxHeight: "85%",
  },
  pickerTitle: { fontSize: 18, fontWeight: "800", color: CAMPUS_COLORS.text, marginBottom: 10 },
  pickerSearch: {
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    color: CAMPUS_COLORS.text,
    fontSize: 15,
  },
  pickerRow: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: CAMPUS_COLORS.border },
  pickerRowBulk: { backgroundColor: CAMPUS_COLORS.primarySoft },
  pickerName: { fontSize: 16, fontWeight: "700", color: CAMPUS_COLORS.text },
  pickerNameBulk: { color: CAMPUS_COLORS.primaryDark },
  pickerMeta: { fontSize: 12, color: CAMPUS_COLORS.subtext, marginTop: 4 },
  pickerEmpty: { textAlign: "center", color: CAMPUS_COLORS.subtext, paddingVertical: 20 },
  pickerClose: { marginTop: 12, alignItems: "center", paddingVertical: 12 },
  pickerCloseText: { color: CAMPUS_COLORS.primary, fontWeight: "800", fontSize: 15 },
  replyCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  replyTitle: { fontSize: 17, fontWeight: "800", color: CAMPUS_COLORS.text },
  replyCtx: { marginTop: 8, fontSize: 13, color: CAMPUS_COLORS.subtext, lineHeight: 18 },
  replyInput: {
    marginTop: 12,
    minHeight: 100,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 12,
    padding: 12,
    textAlignVertical: "top",
    color: CAMPUS_COLORS.text,
    fontSize: 15,
    backgroundColor: CAMPUS_COLORS.cardMuted,
  },
  replyActions: { flexDirection: "row", justifyContent: "flex-end", gap: 12, marginTop: 14 },
  replyCancel: { paddingVertical: 10, paddingHorizontal: 14 },
  replyCancelText: { color: CAMPUS_COLORS.subtext, fontWeight: "700" },
  replySend: {
    backgroundColor: CAMPUS_COLORS.primary,
    paddingVertical: 10,
    paddingHorizontal: 22,
    borderRadius: 12,
    minWidth: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  replySendText: { color: "#fff", fontWeight: "800" },
});
