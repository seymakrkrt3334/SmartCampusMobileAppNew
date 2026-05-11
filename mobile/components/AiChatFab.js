import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CAMPUS_COLORS from "../constants/campusColors";
import { postAiChat } from "../services/campusApi";

function clientOfflineAssistantReply(userMessage) {
  const q = String(userMessage || "").toLowerCase();
  let lines = [];
  if (/(yemek|menü|kafet|öğle|akşam)/i.test(q)) {
    lines.push("Günlük yemek listesine uygulamadaki **Yemek** sekmesinden ulaşırsınız (yönetici o gün için menü girdiyse listelenir).");
  }
  if (/(ders|program|sınav|derslik|haftalık)/i.test(q)) {
    lines.push("Haftalık ders programı **Program** sekmesindedir.");
  }
  if (/(duyuru|etkinlik|kampüs)/i.test(q)) {
    lines.push("Duyurular ve etkinlikler **Ana** kampüs sayfası ile menüdeki ilgili maddelerden açılır.");
  }
  if (/(harita|bina|yer)/i.test(q)) {
    lines.push("Kampüs haritası **Harita** sekmesindedir.");
  }
  if (lines.length === 0) {
    lines.push("Kampüs özeti: **Ana**, **Program**, **Yemek** ve **Harita** sekmelerinden bilgilere ulaşabilirsiniz.");
  }
  lines.push(
    "Canlı asistan yanıtı şu an sunucuya ulaşılamadığı için gösterilemiyor. İnternetinizi kontrol edin; Expo kullanıyorsanız bilgisayarınızın yerel IP’sinin `EXPO_PUBLIC_API_URL` içinde doğru yazıldığından emin olun ve tekrar deneyin."
  );
  return lines.join("\n\n");
}

/** bottomExtra: alt tab çubuğu üstünde kalmak için (öğrenci sekmeleri ~56–72). */
export default function AiChatFab({ bottomExtra = 16 }) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorHint, setErrorHint] = useState(null);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;
    setErrorHint(null);
    const nextUser = { role: "user", content: text };
    const history = [...messages, nextUser];
    setMessages(history);
    setInput("");
    setLoading(true);
    try {
      const data = await postAiChat({
        messages: history.map((m) => ({ role: m.role, content: m.content })),
      });
      if (data?.disabled) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: data.message || "Canlı AI şu an kullanılamıyor; yukarıdaki sekmelerden bilgilere ulaşabilirsiniz.",
          },
        ]);
        return;
      }
      const reply = data?.reply;
      if (reply) {
        setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
      } else {
        setMessages((prev) => [...prev, { role: "assistant", content: clientOfflineAssistantReply(text) }]);
      }
    } catch (e) {
      const status = e?.response?.status;
      if (status === 401) {
        setErrorHint("Oturum süresi doldu; lütfen tekrar giriş yapın.");
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              "Oturum süresi doldu veya giriş yapılmadı. **Çıkış** yapıp tekrar giriş yaptıktan sonra asistanı yeniden deneyin (AI için sunucuda OPENAI_API_KEY de gerekir).",
          },
        ]);
        return;
      }
      const serverMsg = e?.response?.data?.message;
      if (serverMsg && typeof serverMsg === "string") {
        setMessages((prev) => [...prev, { role: "assistant", content: serverMsg }]);
        return;
      }
      setMessages((prev) => [...prev, { role: "assistant", content: clientOfflineAssistantReply(text) }]);
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages]);

  return (
    <>
      <Pressable
        style={[styles.fab, { bottom: Math.max(insets.bottom, 10) + bottomExtra }]}
        onPress={() => setOpen(true)}
        accessibilityLabel="Kampüs asistanı"
      >
        <MaterialCommunityIcons name="chat-processing" size={26} color="#fff" />
      </Pressable>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Nasıl yardımcı olabilirim?</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={12}>
                <MaterialCommunityIcons name="close" size={24} color={CAMPUS_COLORS.text} />
              </Pressable>
            </View>
            <Text style={styles.sheetSub}>
              Kampüs, ders ve genel sorular. Sunucuya ulaşılamazsa kısa yönlendirme metni gösterilir; canlı yanıt için
              backend&apos;de OPENAI_API_KEY tanımlanabilir.
            </Text>
            {errorHint ? <Text style={styles.err}>{errorHint}</Text> : null}
            <FlatList
              style={styles.list}
              data={messages}
              keyExtractor={(_, i) => String(i)}
              renderItem={({ item }) => (
                <View style={[styles.bubble, item.role === "user" ? styles.bubbleUser : styles.bubbleBot]}>
                  <Text style={styles.bubbleRole}>{item.role === "user" ? "Siz" : "Asistan"}</Text>
                  <Text style={styles.bubbleText}>{item.content}</Text>
                </View>
              )}
              ListEmptyComponent={
                <Text style={styles.empty}>Merhaba — sıkıştığınız konuyu kısaca yazın.</Text>
              }
            />
            {loading ? (
              <ActivityIndicator color={CAMPUS_COLORS.primary} style={{ marginVertical: 6 }} />
            ) : null}
            <View style={styles.row}>
              <TextInput
                style={styles.input}
                placeholder="Mesajınız…"
                placeholderTextColor={CAMPUS_COLORS.subtext}
                value={input}
                onChangeText={setInput}
                multiline
                maxLength={2000}
              />
              <Pressable style={[styles.sendBtn, loading && { opacity: 0.6 }]} onPress={send} disabled={loading}>
                <MaterialCommunityIcons name="send" size={22} color="#fff" />
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    right: 16,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: CAMPUS_COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    zIndex: 50,
  },
  modalRoot: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: {
    backgroundColor: CAMPUS_COLORS.card,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 12,
    maxHeight: "78%",
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sheetTitle: { fontSize: 17, fontWeight: "800", color: CAMPUS_COLORS.text },
  sheetSub: { marginTop: 6, fontSize: 12, color: CAMPUS_COLORS.subtext, lineHeight: 17 },
  err: { marginTop: 8, color: "#b91c1c", fontSize: 13 },
  list: { marginTop: 10, maxHeight: 320 },
  empty: { color: CAMPUS_COLORS.subtext, fontSize: 14, paddingVertical: 12 },
  bubble: {
    marginBottom: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  bubbleUser: {
    alignSelf: "flex-end",
    backgroundColor: CAMPUS_COLORS.softBlue,
    borderColor: CAMPUS_COLORS.border,
    maxWidth: "92%",
  },
  bubbleBot: {
    alignSelf: "flex-start",
    backgroundColor: CAMPUS_COLORS.cardMuted,
    borderColor: CAMPUS_COLORS.border,
    maxWidth: "96%",
  },
  bubbleRole: { fontSize: 11, fontWeight: "800", color: CAMPUS_COLORS.primaryDark, marginBottom: 4 },
  bubbleText: { fontSize: 14, color: CAMPUS_COLORS.text, lineHeight: 20 },
  row: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 8 },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: CAMPUS_COLORS.text,
    backgroundColor: CAMPUS_COLORS.background,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: CAMPUS_COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
