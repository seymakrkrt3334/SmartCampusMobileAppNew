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

export async function createCampusAnnouncement(payload) {
  const headers = await authHeaders();
  const response = await axios.post(
    `${API_BASE_URL}/api/announcements`,
    {
      title: payload.title,
      content: payload.content,
      category: payload.category || "General",
      date: payload.date || new Date().toISOString(),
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
export async function getCampusClassroomsStatus() {
  const headers = await authHeaders();
  const response = await axios.get(`${API_BASE_URL}/api/schedule/classrooms/status`, { headers });
  return {
    serverNowIso: response.data?.serverNowIso || null,
    todayLabel: response.data?.todayLabel || "",
    todayWeekdayIndex: Number(response.data?.todayWeekdayIndex) || 1,
    classrooms: response.data?.classrooms || [],
    todayScheduleEntries: response.data?.todayScheduleEntries || [],
    todayEvents: response.data?.todayEvents || [],
  };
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

export async function postFeedback({ title, message, recipientUserId, recipientLogin }) {
  const headers = await authHeaders();
  const response = await axios.post(
    `${API_BASE_URL}/api/feedback`,
    { title, message, recipientUserId, recipientLogin },
    { headers, timeout: 30000 }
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
