import { isExpoGoClient } from "./pushNotifications";

/** Not zamanı gelince yerel hatırlatma (Expo Go’da da denenebilir; uzak push ayrı). */
export async function scheduleAdminNoteLocalNotification(note) {
  if (!note?.scheduledAt || !note?.title) return null;
  const when = new Date(note.scheduledAt);
  if (!Number.isFinite(when.getTime()) || when.getTime() <= Date.now()) return null;

  let Notifications;
  try {
    Notifications = await import("expo-notifications");
  } catch {
    return null;
  }

  const { status } = await Notifications.getPermissionsAsync();
  let final = status;
  if (status !== "granted") {
    const req = await Notifications.requestPermissionsAsync();
    final = req.status;
  }
  if (final !== "granted") return null;

  if (isExpoGoClient()) {
    return null;
  }

  const trigger =
    Notifications.SchedulableTriggerInputTypes?.DATE != null
      ? { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when }
      : when;

  try {
    return await Notifications.scheduleNotificationAsync({
    content: {
      title: "Günlük not",
      body: note.body ? `${note.title} — ${note.body}` : note.title,
      data: { linkKind: "admin_notes", noteId: note.id },
    },
      trigger,
    });
  } catch {
    return null;
  }
}
