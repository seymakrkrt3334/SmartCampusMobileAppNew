import React from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CampusDecorBackground from "../components/CampusDecorBackground";
import CAMPUS_COLORS from "../constants/campusColors";
import {
  getAppNotifications,
  markAllAppNotificationsRead,
  markAppNotificationRead,
} from "../services/campusApi";
import { inAppRowToPushData } from "../notifications/parsePushNotificationData";
import { navigateFromNotificationData } from "../notifications/navigateFromNotificationData";
import { goAdminDailyNotes } from "../navigation/navigationHelpers";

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

export default function NotificationsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 12) + 16;
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState(null);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [items, setItems] = React.useState([]);

  const load = React.useCallback(() => {
    setLoading(true);
    getAppNotifications()
      .then(async (data) => {
        setLoadError(null);
        setItems(data.notifications || []);
        setUnreadCount(Number(data.unreadCount) || 0);
        await markAllAppNotificationsRead("MESSAGE").catch(() => {});
        const again = await getAppNotifications().catch(() => null);
        if (again?.notifications) {
          setItems(again.notifications);
          setUnreadCount(Number(again.unreadCount) || 0);
        }
      })
      .catch((err) => {
        setItems([]);
        setLoadError(
          err?.response?.data?.message ||
            err?.message ||
            "Bildirimler yüklenemedi. Backend çalışıyor mu?"
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      load();
    }, [load])
  );

  const onPressItem = async (item) => {
    try {
      await markAppNotificationRead(item.id);
    } catch {
      /* ignore */
    }
    setItems((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n))
    );
    if (item.type === "ADMIN_NOTE" && item.linkId) {
      goAdminDailyNotes({ noteId: item.linkId, fromNotification: true });
      return;
    }
    const payload = inAppRowToPushData(item);
    navigateFromNotificationData(navigation, {
      ...payload,
      notificationId: item.id,
      linkKind: item.linkKind,
      linkId: item.linkId,
    });
  };

  const markAll = async () => {
    try {
      await markAllAppNotificationsRead();
      load();
    } catch {
      /* ignore */
    }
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
      {unreadCount > 0 ? (
        <Text style={styles.unreadHint}>{unreadCount} okunmamış bildirim</Text>
      ) : null}
      {loadError ? <Text style={styles.error}>{loadError}</Text> : null}
      {items.some((n) => !n.readAt) ? (
        <Pressable style={styles.markAll} onPress={markAll}>
          <Text style={styles.markAllText}>Tümünü okundu işaretle</Text>
        </Pressable>
      ) : null}
      <FlatList
        contentContainerStyle={[styles.list, { paddingBottom: bottomPad }]}
        data={items}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {loadError
              ? loadError
              : "Henüz bildirim yok. Backend'de npm run seed-notifications çalıştırın veya duyuru/mesaj gönderildiğinde burada görünür."}
          </Text>
        }
        renderItem={({ item }) => {
          const unread = !item.readAt;
          return (
            <Pressable
              style={[styles.card, unread && styles.cardUnread]}
              onPress={() => onPressItem(item)}
            >
              <MaterialCommunityIcons
                name={
                  item.type === "MESSAGE"
                    ? "email"
                    : item.type === "SCHEDULE"
                      ? "calendar-plus"
                      : item.type === "ADMIN_NOTE"
                        ? "notebook-outline"
                        : "bell"
                }
                size={22}
                color={unread ? CAMPUS_COLORS.primaryDark : CAMPUS_COLORS.subtext}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, unread && styles.titleUnread]}>{item.title}</Text>
                <Text style={styles.body} numberOfLines={3}>
                  {item.body}
                </Text>
                <Text style={styles.when}>{formatWhen(item.createdAt)}</Text>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  unreadHint: {
    paddingHorizontal: 16,
    paddingTop: 10,
    color: CAMPUS_COLORS.primaryDark,
    fontWeight: "700",
    fontSize: 13,
  },
  error: {
    marginHorizontal: 16,
    marginTop: 8,
    color: CAMPUS_COLORS.danger || "#b91c1c",
    fontSize: 13,
    lineHeight: 18,
  },
  markAll: { padding: 12, alignItems: "flex-end" },
  markAllText: { color: CAMPUS_COLORS.primaryDark, fontWeight: "700", fontSize: 13 },
  list: { paddingHorizontal: 16, paddingTop: 8 },
  card: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    marginBottom: 10,
    borderRadius: 12,
    backgroundColor: CAMPUS_COLORS.card,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  cardUnread: {
    borderColor: CAMPUS_COLORS.primary,
    backgroundColor: CAMPUS_COLORS.primarySoft,
  },
  title: { fontWeight: "700", color: CAMPUS_COLORS.text, fontSize: 14 },
  titleUnread: { color: CAMPUS_COLORS.primaryDark },
  body: { color: CAMPUS_COLORS.subtext, fontSize: 13, marginTop: 4, lineHeight: 18 },
  when: { color: CAMPUS_COLORS.subtext, fontSize: 11, marginTop: 6 },
  empty: { textAlign: "center", color: CAMPUS_COLORS.subtext, marginTop: 48, paddingHorizontal: 24 },
});
