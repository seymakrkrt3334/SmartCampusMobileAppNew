import axios from "axios";
import * as SecureStore from "expo-secure-store";
import { API_BASE_URL } from "../config/apiBaseUrl";

/** Kayıt formu: giriş yapmadan fakülte / bölüm / sınıf ağacı (Smart Campus). */
export async function getRegisterCatalog() {
  const response = await axios.get(`${API_BASE_URL}/api/auth/register/catalog`, { timeout: 20000 });
  return response.data?.faculties || [];
}

export async function authHeaders() {
  const token = await SecureStore.getItemAsync("accessToken");
  if (!token) return {};
  return { Authorization: `Bearer ${token}` };
}

export async function getAuthMe() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/auth/me`, { headers });
  return response.data?.user || null;
}

/** Expo push token — telefon bildirimleri için. */
export async function registerPushToken({ token, platform }) {
  const headers = await authHeaders();
  await axios.post(
    `${API_BASE_URL}/api/auth/push-token`,
    { token, platform },
    { headers, timeout: 15000 }
  );
}

/** Profil fotoğrafı URL (https) veya null / "" ile kaldırma. */
export async function patchMyAvatarUrl(avatarUrl) {
  const headers = await authHeaders();
  const response = await axios.patch(
    `${API_BASE_URL}/api/auth/me/profile`,
    { avatarUrl },
    { headers, timeout: 20000 }
  );
  return response.data?.user || null;
}

export async function getCampusAnnouncements() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/announcements`, { headers });
  return (response.data?.announcements || []).map((item) => ({
    ...item,
    category: item.category || "General",
  }));
}

export async function getAnnouncementAudienceOptions() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/announcements/audience-options`, {
    headers,
    timeout: 25000,
  });
  return response.data;
}

export async function createCampusAnnouncement(payload) {
  const headers = await authHeaders();
  const response = await axios.post(
    `${API_BASE_URL}/api/announcements`,
    {
      title: payload.title,
      content: payload.content,
      category: payload.category || "General",
      date: payload.date || new Date().toISOString(),
      audienceScope: payload.audienceScope || "TARGETED",
      programClassIds: payload.programClassIds || [],
      userIds: payload.userIds || [],
    },
    { headers }
  );
  return response.data;
}

export async function deleteCampusAnnouncement(id) {
  const headers = await authHeaders();
  const response = await axios.delete(`${API_BASE_URL}/api/announcements/${id}`, { headers });
  return response.data;
}

export async function getCampusEvents() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/events`, { headers });
  return (response.data?.events || []).map((item) => ({
    ...item,
    location: item.location || "Campus",
    description: item.description || item.content || "",
  }));
}

export async function createCampusEvent(payload) {
  const headers = await authHeaders();
  const response = await axios.post(
    `${API_BASE_URL}/api/events`,
    {
      title: payload.title,
      description: payload.description,
      location: payload.location || "Campus",
      category: payload.category || "General",
      date: payload.date || new Date().toISOString(),
      timeSlot: payload.timeSlot,
      dayOfWeek: payload.dayOfWeek,
    },
    { headers }
  );
  return response.data;
}

export async function deleteCampusEvent(id) {
  const headers = await authHeaders();
  const response = await axios.delete(`${API_BASE_URL}/api/events/${id}`, { headers });
  return response.data;
}

export async function getCampusSchedule() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/schedule`, { headers });
  return {
    schedule: response.data?.schedule || [],
    needsProgramAssignment: Boolean(response.data?.needsProgramAssignment),
  };
}

export async function getCampusClassrooms() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/schedule/classrooms/all`, { headers });
  return response.data?.classrooms || [];
}

/**
 * Tüm derslikler için anlık doluluk + bugünün ders programı + bugün gerçekleşen etkinlikler.
 * Hem öğrenci hem öğretim elemanı görüntüler; ekran tarafı an itibarıyla
 * boş/dolu rozetlerini ve en yakın alternatifi hesaplar.
 */
export async function getAvailableClassrooms({ dayOfWeek, timeSlot, date }) {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/schedule/classrooms/available`, {
    headers,
    params: { dayOfWeek, timeSlot, date: date || undefined },
    timeout: 20000,
  });
  return response.data;
}

export async function getCampusClassroomsStatus() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/schedule/classrooms/status`, { headers });
  return response.data || {};
}

/** Hoca/admin: bugünkü dersi iptal (derslik boşalır, sınıfa bildirim). */
export async function cancelScheduleEntry(entryId) {
  const headers = await authHeaders();
  const response = await axios.post(
    `${API_BASE_URL}/api/schedule/entry/${entryId}/cancel`,
    {},
    { headers, timeout: 20000 }
  );
  return response.data;
}

/** Test: sanal saati ileri sar (backend ALLOW_TIME_SIMULATION=1 gerekir). */
export async function advanceSimulatedTime(minutes = 40) {
  const headers = await authHeaders();
  const response = await axios.post(
    `${API_BASE_URL}/api/schedule/dev/advance-time`,
    { minutes },
    { headers, timeout: 15000 }
  );
  return response.data;
}

export async function getFacultyAlerts() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/campus/alerts/faculty`, { headers });
  return response.data || { alerts: [], unreadCount: 0 };
}

export async function markFacultyAlertRead(alertId) {
  const headers = await authHeaders();
  await axios.patch(`${API_BASE_URL}/api/campus/alerts/faculty/${alertId}/read`, {}, { headers });
}

/** Kampüs rehberi maddeleri (giriş yapmış tüm roller; düzenleme yalnız admin web). */
export async function getCampusGuides() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/campus/guides`, { headers });
  return response.data?.guides || [];
}

export async function getCampusMealToday() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/campus/meals/today`, { headers, timeout: 15000 });
  return response.data;
}

/** @param {{ message?: string, messages?: { role: string, content: string }[] }} payload */
export async function postAiChat(payload) {
  const headers = await authHeaders();
  const response = await axios.post(`${API_BASE_URL}/api/ai/chat`, payload, { headers, timeout: 90000 });
  return response.data;
}

/** Mesaj gönderebileceğin kullanıcılar (rol kuralları sunucuda). */
export async function getFeedbackRecipients(q = "") {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/feedback/recipients`, {
    headers,
    params: { q: q || undefined },
    timeout: 20000,
  });
  return response.data?.options || [];
}

export async function postFeedback({ title, message, recipientUserId, recipientLogin, recipientTarget }) {
  const headers = await authHeaders();
  const response = await axios.post(
    `${API_BASE_URL}/api/feedback`,
    { title, message, recipientUserId, recipientLogin, recipientTarget },
    { headers, timeout: recipientTarget ? 120000 : 30000 }
  );
  return response.data;
}

export async function postFeedbackReply({ parentId, message }) {
  const headers = await authHeaders();
  const response = await axios.post(
    `${API_BASE_URL}/api/feedback/reply`,
    { parentId, message },
    { headers, timeout: 30000 }
  );
  return response.data;
}

export async function getMyFeedbacks() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/feedback/my`, { headers, timeout: 20000 });
  return response.data?.feedbacks || [];
}

export async function getUnreadFeedbackCount() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/feedback/unread-count`, {
    headers,
    timeout: 15000,
  });
  return Number(response.data?.unreadCount || 0);
}

/** Akademik ağaç (ADMIN + FACULTY). Her bölümün her sınıfı için ayrı program girilir. */
export async function getAcademicFaculties() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/academic/faculties`, { headers });
  return response.data?.faculties || [];
}

export async function getAcademicScheduleEntries(programClassId) {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/academic/schedule-entries`, {
    headers,
    params: { programClassId },
  });
  return response.data?.scheduleEntries || [];
}

export async function createAcademicScheduleEntry(payload) {
  const headers = await authHeaders();
  const response = await axios.post(`${API_BASE_URL}/api/academic/schedule-entries`, payload, { headers });
  return response.data;
}

export async function deleteAcademicScheduleEntry(id) {
  const headers = await authHeaders();
  const response = await axios.delete(`${API_BASE_URL}/api/academic/schedule-entries/${id}`, { headers });
  return response.data;
}

export async function getFacultyTeachingCourses() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/academic/faculty-teaching`, { headers });
  return response.data || { courses: [], programClasses: [] };
}

export async function createMakeupLesson(payload) {
  const headers = await authHeaders();
  const response = await axios.post(`${API_BASE_URL}/api/academic/makeup-lessons`, payload, { headers });
  return response.data;
}

export async function getAppNotifications() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/campus/notifications`, { headers });
  return response.data || { notifications: [], unreadCount: 0 };
}

export async function markAppNotificationRead(id) {
  const headers = await authHeaders();
  await axios.patch(`${API_BASE_URL}/api/campus/notifications/${id}/read`, {}, { headers });
}

export async function markAllAppNotificationsRead(type) {
  const headers = await authHeaders();
  await axios.patch(`${API_BASE_URL}/api/campus/notifications/read-all`, null, {
    headers,
    params: type ? { type } : {},
  });
}

export async function getAdminDailyNotes() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/campus/admin-notes`, { headers });
  return response.data || { notes: [], nextNote: null };
}

export async function createAdminNote(payload) {
  const headers = await authHeaders();
  const response = await axios.post(`${API_BASE_URL}/api/campus/admin-notes`, payload, { headers });
  return response.data;
}

export async function completeAdminNote(id) {
  const headers = await authHeaders();
  const response = await axios.patch(
    `${API_BASE_URL}/api/campus/admin-notes/${id}/complete`,
    {},
    { headers }
  );
  return response.data;
}

export async function deleteAdminNote(id) {
  const headers = await authHeaders();
  const response = await axios.delete(`${API_BASE_URL}/api/campus/admin-notes/${id}`, { headers });
  return response.data;
}

export async function getUnreadNotificationCount() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/campus/notifications`, { headers, timeout: 12000 });
  return Number(response.data?.unreadCount || 0);
}
