import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CampusDecorBackground from "../components/CampusDecorBackground";
import CAMPUS_COLORS from "../constants/campusColors";
import { getCampusMealToday } from "../services/campusApi";

function formatTrDateLabel(dateKey) {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return "";
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return dateKey;
  return dt.toLocaleDateString("tr-TR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function CampusFoodPlaceholderScreen() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 16) + 24;
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dateKey, setDateKey] = useState("");
  const [content, setContent] = useState(null);
  const [loadError, setLoadError] = useState(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const data = await getCampusMealToday();
      setDateKey(data?.dateKey || "");
      setContent(data?.menu?.content ?? null);
    } catch (e) {
      setDateKey("");
      setContent(null);
      const msg =
        e?.response?.data?.message ||
        (e?.code === "ECONNABORTED" ? "İstek zaman aşımına uğradı." : null) ||
        (e?.message === "Network Error" ? "Sunucuya ulaşılamadı. EXPO_PUBLIC_API_URL ve ağı kontrol edin." : null) ||
        "Menü yüklenemedi.";
      setLoadError(msg);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load().finally(() => setLoading(false));
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const dateLabel = formatTrDateLabel(dateKey);

  return (
    <View style={styles.screenRoot}>
      <CampusDecorBackground />
      <ScrollView
        style={styles.wrap}
        contentContainerStyle={[styles.inner, { paddingBottom: bottomPad }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CAMPUS_COLORS.primary} />
        }
      >
      <View style={styles.card}>
        <MaterialCommunityIcons name="silverware-fork-knife" size={44} color={CAMPUS_COLORS.primary} />
        <Text style={styles.title}>Bugün yemekhane</Text>
        {dateKey ? (
          <Text style={styles.dateLine}>
            {dateLabel ? (
              <>
                <Text style={styles.dateBold}>{dateLabel}</Text>
                <Text style={styles.dateSub}> ({dateKey})</Text>
              </>
            ) : (
              <>
                Tarih (İstanbul): <Text style={styles.dateBold}>{dateKey}</Text>
              </>
            )}
          </Text>
        ) : null}
        {loading ? (
          <ActivityIndicator color={CAMPUS_COLORS.primary} style={{ marginTop: 16 }} />
        ) : loadError ? (
          <>
            <Text style={styles.err}>{loadError}</Text>
            <Pressable style={styles.retryBtn} onPress={onRefresh}>
              <Text style={styles.retryText}>Yeniden dene</Text>
            </Pressable>
          </>
        ) : content ? (
          <Text style={styles.menu}>{content}</Text>
        ) : (
          <Text style={styles.sub}>
            Bu gün için menü henüz girilmedi. Yönetim panelinden günlük yemek alanından ekleyebilir veya geliştirme için
            veritabanında bugünün tarihine (İstanbul) örnek kayıt oluşturmak üzere{" "}
            <Text style={styles.mono}>npx prisma db seed</Text> çalıştırabilirsiniz.
          </Text>
        )}
      </View>
      <Text style={styles.note}>
        Menü, İstanbul saatine göre seçilen takvim günüyle eşleşir; tüm giriş yapmış kullanıcılar aynı günkü metni görür.
      </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  wrap: { flex: 1, backgroundColor: "transparent" },
  inner: { padding: 16, paddingTop: 20 },
  card: {
    borderRadius: 20,
    backgroundColor: CAMPUS_COLORS.card,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    padding: 28,
    alignItems: "center",
  },
  title: { marginTop: 14, fontSize: 18, fontWeight: "800", color: CAMPUS_COLORS.text },
  dateLine: { marginTop: 8, fontSize: 13, color: CAMPUS_COLORS.subtext, textAlign: "center" },
  dateBold: { fontWeight: "800", color: CAMPUS_COLORS.text },
  dateSub: { fontWeight: "500", color: CAMPUS_COLORS.subtext },
  menu: {
    marginTop: 16,
    alignSelf: "stretch",
    fontSize: 15,
    lineHeight: 24,
    color: CAMPUS_COLORS.text,
    fontWeight: "600",
  },
  sub: { marginTop: 16, fontSize: 14, color: CAMPUS_COLORS.subtext, textAlign: "center", lineHeight: 21 },
  mono: { fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 12 },
  err: { marginTop: 16, fontSize: 14, color: "#b91c1c", textAlign: "center", lineHeight: 21 },
  retryBtn: {
    marginTop: 14,
    backgroundColor: CAMPUS_COLORS.primary,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  retryText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  note: { marginTop: 14, fontSize: 12, color: CAMPUS_COLORS.subtext, lineHeight: 18, textAlign: "center" },
});
