import type {
  NotificationParams,
  NotificationRole,
  NotificationScreenPath,
  NotificationType,
  ParsedNotificationPayload,
  PushNotificationData,
  RawPushNotificationData,
} from "../types/pushNotifications";

const ROLES: NotificationRole[] = ["admin", "academician", "student", "system"];

const SCREENS: NotificationScreenPath[] = [
  "/(student)/grades",
  "/(student)/schedule",
  "/(student)/classrooms",
  "/(academic)/appointments",
  "/(academic)/schedule",
  "/(academic)/schedule-editor",
  "/(admin)/daily-notes",
  "/(admin)/dashboard",
  "/(shared)/emergency",
  "/(shared)/notifications",
  "/(shared)/announcements",
  "/(shared)/messages",
  "/(shared)/events",
];

const LINK_KIND_TO_SCREEN: Record<string, NotificationScreenPath> = {
  schedule: "/(student)/schedule",
  classrooms: "/(student)/classrooms",
  feedback: "/(shared)/messages",
  admin_notes: "/(admin)/daily-notes",
  announcements: "/(shared)/announcements",
  faculty_plan: "/(academic)/appointments",
  events: "/(shared)/events",
  emergency: "/(shared)/emergency",
  grades: "/(student)/grades",
};

const TYPE_DEFAULTS: Partial<
  Record<NotificationType, { screen: NotificationScreenPath; senderRole: NotificationRole }>
> = {
  GRADE_RELEASED: { screen: "/(student)/grades", senderRole: "academician" },
  EXAM_CANCELLED: { screen: "/(student)/schedule", senderRole: "academician" },
  MEETING_REQUEST: { screen: "/(academic)/appointments", senderRole: "student" },
  CAMPUS_EMERGENCY: { screen: "/(shared)/emergency", senderRole: "system" },
  ADMIN_NOTE: { screen: "/(admin)/daily-notes", senderRole: "system" },
  SCHEDULE_UPDATE: { screen: "/(student)/schedule", senderRole: "system" },
  CLASSROOM_ALERT: { screen: "/(student)/classrooms", senderRole: "system" },
  ANNOUNCEMENT: { screen: "/(shared)/announcements", senderRole: "admin" },
  MESSAGE: { screen: "/(shared)/messages", senderRole: "system" },
};

function asString(v: unknown): string {
  if (v == null) return "";
  return String(v).trim();
}

function parseRole(v: unknown, fallback: NotificationRole): NotificationRole {
  const s = asString(v).toLowerCase();
  if (ROLES.includes(s as NotificationRole)) return s as NotificationRole;
  if (s === "faculty") return "academician";
  return fallback;
}

function parseType(v: unknown): NotificationType {
  const s = asString(v).toUpperCase();
  if (s) return s as NotificationType;
  return "GENERAL";
}

function parseScreen(v: unknown, linkKind: string): NotificationScreenPath {
  const s = asString(v);
  if (SCREENS.includes(s as NotificationScreenPath)) {
    return s as NotificationScreenPath;
  }
  const fromKind = LINK_KIND_TO_SCREEN[linkKind.toLowerCase()];
  if (fromKind) return fromKind;
  return "/(shared)/notifications";
}

export function parseNotificationParams(raw: unknown): NotificationParams {
  if (raw == null || raw === "") return {};
  if (typeof raw === "object" && !Array.isArray(raw)) {
    return Object.fromEntries(
      Object.entries(raw as Record<string, unknown>).map(([k, v]) => [k, v as string | number | boolean])
    );
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as NotificationParams;
      }
    } catch {
      /* ignore */
    }
  }
  return {};
}

export function parsePushNotificationData(
  raw: RawPushNotificationData | null | undefined
): ParsedNotificationPayload | null {
  if (!raw || typeof raw !== "object") return null;

  const type = parseType(raw.type);
  const defaults = TYPE_DEFAULTS[type];
  const linkKind = asString(raw.linkKind) || null;
  const linkIdRaw = raw.linkId ?? raw.link_id;
  const linkId =
    linkIdRaw != null && linkIdRaw !== "" && !Number.isNaN(Number(linkIdRaw))
      ? Number(linkIdRaw)
      : null;

  const params = parseNotificationParams(raw.params);
  if (linkId != null && params.linkId == null) {
    params.linkId = linkId;
  }

  const senderRole = parseRole(raw.senderRole ?? raw.sender_role, defaults?.senderRole ?? "system");
  const targetRole = parseRole(raw.targetRole ?? raw.target_role, "student");
  const screen = parseScreen(raw.screen, linkKind || "");

  const notificationIdRaw = raw.notificationId ?? raw.notification_id;
  const notificationId =
    notificationIdRaw != null && notificationIdRaw !== "" && !Number.isNaN(Number(notificationIdRaw))
      ? Number(notificationIdRaw)
      : undefined;

  return {
    type,
    senderRole,
    targetRole,
    screen,
    params: Object.keys(params).length ? params : undefined,
    notificationId,
    linkKind,
    linkId,
    raw,
  };
}

/** Uygulama içi API bildirim satırı → routing payload */
export function inAppRowToPushData(row: {
  id?: number;
  type?: string;
  linkKind?: string | null;
  linkId?: number | null;
}): PushNotificationData {
  const type = parseType(row.type);
  const defaults = TYPE_DEFAULTS[type];
  const linkKind = asString(row.linkKind);
  return {
    type,
    senderRole: defaults?.senderRole ?? "system",
    targetRole: "student",
    screen: parseScreen(undefined, linkKind),
    params: row.linkId != null ? { linkId: row.linkId } : undefined,
    notificationId: row.id,
    linkKind: row.linkKind ?? null,
    linkId: row.linkId ?? null,
  };
}
