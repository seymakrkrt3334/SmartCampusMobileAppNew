/**
 * Sınıflar API tipleri — GET /api/schedule/classrooms/status
 * (Proje JS; yeni TS dosyalarında import edilebilir.)
 */

export type RoomLiveStatus = "busy" | "available" | "holiday";

export interface RoomComputed {
  status: RoomLiveStatus;
  current: {
    kind: "class" | "event";
    title: string;
    timeText: string;
    subtitle?: string;
  } | null;
  next: {
    startMin: number;
    endMin: number;
    title: string;
    timeText: string;
  } | null;
}

export interface HourlySlot {
  hour: string;
  status: "busy" | "free";
  label: string;
  kind: string | null;
}

export interface ClassroomRoomDto {
  name: string;
  building: string | null;
  room: string | null;
  floorLabel: string | null;
  capacity: number | null;
  statusLabel: string;
  timelineBusyRatio: number;
  hourlySlots: HourlySlot[];
  computed: RoomComputed;
  faculty: string | null;
  department: string | null;
  lessonsToday: Array<{
    id: number;
    timeSlot: string;
    courseName: string;
    courseCode?: string;
    instructor?: string;
  }>;
  myLessonsToday?: Array<{ id: number; timeSlot: string; courseName: string }>;
  hasMyLessonToday?: boolean;
}

export type ClassroomsViewMode = "student" | "faculty" | "admin";

export interface ClassroomsStatusResponse {
  viewMode: ClassroomsViewMode;
  scopeLabel?: string | null;
  allCampus?: boolean;
  rooms: ClassroomRoomDto[];
  todayLabel: string;
  serverNowIso: string;
  refreshIntervalSec: number;
  isOfficialHoliday: boolean;
  faculty?: { id: number; name: string } | null;
}
