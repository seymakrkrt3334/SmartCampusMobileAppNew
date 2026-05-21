/**
 * Expo Push `data` alanı — tüm değerler string (Expo API kuralı).
 * @see https://docs.expo.dev/push-notifications/sending-notifications/
 */

const VALID_SCREENS = new Set([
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
]);

const TYPE_ROUTING = {
  GRADE_RELEASED: {
    screen: "/(student)/grades",
    senderRole: "academician",
    targetRole: "student",
  },
  EXAM_CANCELLED: {
    screen: "/(student)/schedule",
    senderRole: "academician",
    targetRole: "student",
  },
  MEETING_REQUEST: {
    screen: "/(academic)/appointments",
    senderRole: "student",
    targetRole: "academician",
  },
  CAMPUS_EMERGENCY: {
    screen: "/(shared)/emergency",
    senderRole: "system",
    targetRole: "student",
  },
  ADMIN_NOTE: {
    screen: "/(admin)/daily-notes",
    senderRole: "system",
    targetRole: "admin",
  },
  SCHEDULE_UPDATE: {
    screen: "/(student)/schedule",
    senderRole: "system",
    targetRole: "student",
  },
  CLASSROOM_ALERT: {
    screen: "/(student)/classrooms",
    senderRole: "system",
    targetRole: "student",
  },
  ANNOUNCEMENT: {
    screen: "/(shared)/announcements",
    senderRole: "admin",
    targetRole: "student",
  },
  MESSAGE: {
    screen: "/(shared)/messages",
    senderRole: "system",
    targetRole: "student",
  },
};

const LINK_KIND_SCREEN = {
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

function str(v) {
  if (v == null) return "";
  return String(v).trim();
}

/**
 * @param {{
 *   type: string,
 *   senderRole?: string,
 *   targetRole?: string,
 *   screen?: string,
 *   params?: Record<string, string|number|boolean>,
 *   linkKind?: string|null,
 *   linkId?: number|null,
 *   notificationId?: number|null,
 * }} input
 * @returns {Record<string, string>}
 */
function buildPushData(input) {
  const type = str(input.type || "GENERAL").toUpperCase();
  const preset = TYPE_ROUTING[type] || {};
  const linkKind = str(input.linkKind);
  let screen = str(input.screen) || preset.screen || LINK_KIND_SCREEN[linkKind] || "/(shared)/notifications";
  if (!VALID_SCREENS.has(screen)) {
    screen = "/(shared)/notifications";
  }

  const data = {
    type,
    senderRole: str(input.senderRole || preset.senderRole || "system"),
    targetRole: str(input.targetRole || preset.targetRole || "student"),
    screen,
  };

  const params = input.params && typeof input.params === "object" ? { ...input.params } : {};
  if (input.linkId != null && params.linkId == null) {
    params.linkId = input.linkId;
  }
  if (Object.keys(params).length > 0) {
    data.params = JSON.stringify(params);
  }

  if (linkKind) data.linkKind = linkKind;
  if (input.linkId != null) data.linkId = String(input.linkId);
  if (input.notificationId != null) data.notificationId = String(input.notificationId);

  return data;
}

/** Test / Expo Push Tool için örnek mesaj gövdeleri */
const TEST_PAYLOADS = {
  gradeReleasedStudent: (expoPushToken, overrides = {}) => ({
    to: expoPushToken,
    sound: "default",
    title: overrides.title || "Sınav notu yayınlandı",
    body: overrides.body || "CS101 — Ara sınav notunuz sisteme girildi.",
    priority: "high",
    channelId: "default",
    data: buildPushData({
      type: "GRADE_RELEASED",
      senderRole: "academician",
      targetRole: "student",
      screen: "/(student)/grades",
      params: { courseId: "CS101", examId: "midterm-1", grade: "85" },
      ...overrides.dataFields,
    }),
  }),

  meetingRequestAcademician: (expoPushToken, overrides = {}) => ({
    to: expoPushToken,
    sound: "default",
    title: overrides.title || "Yeni randevu talebi",
    body: overrides.body || "Ayşe Yılmaz — Ofis saati randevusu istedi.",
    priority: "high",
    channelId: "default",
    data: buildPushData({
      type: "MEETING_REQUEST",
      senderRole: "student",
      targetRole: "academician",
      screen: "/(academic)/appointments",
      params: { appointmentId: "550", studentId: "42", slot: "2026-05-22T14:00:00" },
      ...overrides.dataFields,
    }),
  }),

  campusEmergencyBroadcast: (expoPushToken, overrides = {}) => ({
    to: expoPushToken,
    sound: "default",
    title: overrides.title || "ACİL DURUM — Kampüs",
    body: overrides.body || "Rektörlük: Kampüste tahliye tatbikatı başladı. Lütfen en yakın çıkışa gidin.",
    priority: "high",
    channelId: "default",
    data: buildPushData({
      type: "CAMPUS_EMERGENCY",
      senderRole: "admin",
      targetRole: "student",
      screen: "/(shared)/emergency",
      params: {
        emergencyId: "EMRG-2026-001",
        broadcast: true,
        severity: "critical",
      },
      ...overrides.dataFields,
    }),
  }),
};

module.exports = {
  buildPushData,
  TEST_PAYLOADS,
  TYPE_ROUTING,
};
