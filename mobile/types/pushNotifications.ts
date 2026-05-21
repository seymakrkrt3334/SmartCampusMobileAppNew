/**
 * Smart Campus — push & in-app bildirim veri modeli.
 * Expo Push API: `data` alanındaki tüm değerler string olmalı; `params` JSON string.
 */

export type NotificationRole = "admin" | "academician" | "student" | "system";

export type NotificationType =
  | "GRADE_RELEASED"
  | "EXAM_CANCELLED"
  | "MEETING_REQUEST"
  | "CAMPUS_EMERGENCY"
  | "SCHEDULE_UPDATE"
  | "CLASSROOM_ALERT"
  | "ANNOUNCEMENT"
  | "ADMIN_NOTE"
  | "MESSAGE"
  | "GENERAL";

/** Expo Router uyumlu rota anahtarları (React Navigation’a çözülür). */
export type NotificationScreenPath =
  | "/(student)/grades"
  | "/(student)/schedule"
  | "/(student)/classrooms"
  | "/(academic)/appointments"
  | "/(academic)/schedule"
  | "/(academic)/schedule-editor"
  | "/(admin)/daily-notes"
  | "/(admin)/dashboard"
  | "/(shared)/emergency"
  | "/(shared)/notifications"
  | "/(shared)/announcements"
  | "/(shared)/messages"
  | "/(shared)/events";

export type NotificationParams = Record<string, string | number | boolean>;

/** `expo-notifications` content.data — ham (string) veya normalize edilmiş. */
export type RawPushNotificationData = Record<string, unknown>;

export interface PushNotificationData {
  type: NotificationType;
  senderRole: NotificationRole;
  targetRole: NotificationRole;
  screen: NotificationScreenPath;
  params?: NotificationParams;
  /** Uygulama içi bildirim kaydı */
  notificationId?: number;
  /** Eski backend alanları (geriye uyum) */
  linkKind?: string | null;
  linkId?: number | null;
}

export interface ParsedNotificationPayload extends PushNotificationData {
  /** Orijinal ham data (debug) */
  raw: RawPushNotificationData;
}
