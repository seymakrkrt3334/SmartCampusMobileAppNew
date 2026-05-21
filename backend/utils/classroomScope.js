const { parseTimeSlotRange } = require("./scheduleValidation");
const { roomNamesMatch } = require("./classroomAvailability");

function formatClassroomRecord(c) {
  return [c.building, c.room].filter(Boolean).join(" ").trim();
}

async function resolveUserFacultyId(prisma, user) {
  if (!user) return null;
  if (user.department?.facultyId) return user.department.facultyId;
  if (user.programClass?.department?.facultyId) return user.programClass.department.facultyId;
  const fc = user.facultyClasses?.[0]?.programClass?.department?.facultyId;
  return fc ?? null;
}

async function loadUserContext(prisma, userId) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      role: true,
      programClassId: true,
      departmentId: true,
      department: { select: { facultyId: true, name: true, faculty: { select: { id: true, name: true } } } },
      programClass: {
        select: {
          id: true,
          classYear: true,
          department: {
            select: {
              facultyId: true,
              name: true,
              faculty: { select: { id: true, name: true } },
            },
          },
        },
      },
      facultyClasses: {
        select: {
          programClass: {
            select: {
              id: true,
              department: { select: { facultyId: true, name: true } },
            },
          },
        },
      },
    },
  });
}

/** Öğrencinin kendi ders programı (sınıfına göre). */
async function loadStudentScheduleEntries(prisma, programClassId) {
  if (!programClassId) return [];
  return prisma.courseScheduleEntry.findMany({
    where: { programClassId, cancelledAt: null },
    orderBy: [{ weekdayIndex: "asc" }, { sortOrder: "asc" }],
  });
}

/** Akademisyenin bugünkü dersleri (isim eşleşmesi). */
async function loadFacultyTodayEntries(prisma, instructorName, weekdayIndex) {
  const name = String(instructorName || "").trim();
  if (!name) return [];
  return prisma.courseScheduleEntry.findMany({
    where: {
      weekdayIndex,
      cancelledAt: null,
      instructor: { contains: name },
    },
    include: {
      programClass: {
        include: { department: { include: { faculty: true } } },
      },
    },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
}

function buildOccupancyForRoom(scheduleItems, eventItems) {
  const list = [];
  for (const item of scheduleItems) {
    const slot = parseTimeSlotRange(item.timeSlot);
    if (!slot) continue;
    list.push({
      kind: "class",
      startMin: slot.start,
      endMin: slot.end,
      timeText: item.timeSlot,
      title: item.courseName + (item.lessonKind === "LAB" ? " (LAB)" : ""),
      subtitle: [item.courseCode, item.instructor].filter(Boolean).join(" · "),
      raw: item,
    });
  }
  for (const ev of eventItems) {
    const d = new Date(ev.date);
    if (!Number.isFinite(d.getTime())) continue;
    const startMin = d.getHours() * 60 + d.getMinutes();
    const endMin = Math.min(startMin + 90, 22 * 60);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    list.push({
      kind: "event",
      startMin,
      endMin,
      timeText: `${hh}:${mm}`,
      title: ev.title || "Etkinlik",
      subtitle: ev.category ? `Etkinlik · ${ev.category}` : "Etkinlik",
      raw: ev,
    });
  }
  list.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  return list;
}

function computeRoomStatus(occupancy, nowMin) {
  if (!occupancy.length) {
    return { status: "available", current: null, next: null };
  }
  let current = null;
  let next = null;
  for (const slot of occupancy) {
    if (nowMin >= slot.startMin && nowMin < slot.endMin) {
      current = slot;
      break;
    }
    if (slot.startMin > nowMin && !next) {
      next = slot;
    }
  }
  if (current) return { status: "busy", current, next };
  if (next) return { status: "available", current: null, next };
  return { status: "available", current: null, next: null };
}

/** UI: DOLU / BOŞ metinleri (TR). */
function formatSmartStatusLabel(computed, holiday) {
  if (holiday) return "Resmi tatil — ders yok";
  if (!computed) return "BOŞ";
  if (computed.status === "busy" && computed.current) {
    return `DOLU (Şu anki Ders: ${computed.current.title})`;
  }
  if (computed.next) {
    return `BOŞ (Bir sonraki ders saat ${formatMinHM(computed.next.startMin)}'de)`;
  }
  return "BOŞ (Bugün bu salonda başka ders yok)";
}

function parseFloorFromClassroom(meta) {
  if (!meta) return null;
  const info = String(meta.info || "");
  const mInfo = info.match(/kat\s*(\d+)/i);
  if (mInfo) return `${mInfo[1]}. kat`;
  const building = String(meta.building || "");
  const mB = building.match(/(\d+)\s*\.?\s*kat/i);
  if (mB) return `${mB[1]}. kat`;
  if (/zemin/i.test(building) || /zemin/i.test(info)) return "Zemin kat";
  return null;
}

function mapScheduleEntry(e) {
  return {
    id: e.id,
    classroom: e.classroom,
    dayOfWeek: e.dayOfWeek,
    weekdayIndex: e.weekdayIndex,
    timeSlot: e.timeSlot,
    courseName: e.courseName,
    courseCode: e.courseCode,
    instructor: e.instructor,
    lessonKind: e.lessonKind,
    programClass: e.programClass
      ? {
          id: e.programClass.id,
          classYear: e.programClass.classYear,
          department: e.programClass.department
            ? {
                id: e.programClass.department.id,
                name: e.programClass.department.name,
                faculty: e.programClass.department.faculty
                  ? {
                      id: e.programClass.department.faculty.id,
                      name: e.programClass.department.faculty.name,
                    }
                  : null,
              }
            : null,
        }
      : null,
  };
}

function buildHourlySlots(occupancy) {
  const slots = [];
  for (let h = 8; h < 20; h += 1) {
    const start = h * 60;
    const end = (h + 1) * 60;
    const hit = occupancy.find((o) => o.startMin < end && start < o.endMin);
    slots.push({
      hour: `${String(h).padStart(2, "0")}:00`,
      status: hit ? "busy" : "free",
      label: hit ? hit.title : "Boş",
      kind: hit?.kind || null,
    });
  }
  return slots;
}

function findNextFacultyClassConflict(facultyEntries, todayEvents, nowMin) {
  for (const entry of facultyEntries) {
    const slot = parseTimeSlotRange(entry.timeSlot);
    if (!slot || slot.start <= nowMin) continue;

    const conflictEvent = todayEvents.find((ev) => {
      const d = new Date(ev.date);
      const evStart = d.getHours() * 60 + d.getMinutes();
      const evEnd = Math.min(evStart + 90, 22 * 60);
      if (!(slot.start < evEnd && evStart < slot.end)) return false;
      return roomNamesMatch(entry.classroom, ev.location);
    });

    if (conflictEvent) {
      return { entry, event: conflictEvent };
    }
  }
  return null;
}

function formatMinHM(totalMin) {
  const h = Math.floor(totalMin / 60);
  const mm = totalMin % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** Derslik şu an boşsa, bir sonraki derse kadar olan aralığın kısa açıklaması. */
function mapLessonRow(e) {
  const room = String(e.classroom || "").trim();
  const instr = String(e.instructor || "").trim();
  return {
    id: e.id,
    timeSlot: e.timeSlot,
    courseName: e.courseName,
    courseCode: e.courseCode,
    classroom: room && room !== "-" ? room : null,
    instructor: instr || null,
    lessonKind: e.lessonKind,
  };
}

/**
 * Bugünkü tüm ders programı + etkinliklerden canlı doluluk listesi (öğrenci / hoca).
 * @param {object} opts
 * @param {Array} opts.classrooms - prisma classroom rows with department
 * @param {Array} opts.todayEntries - CourseScheduleEntry bugün
 * @param {Array} opts.todayEvents - Event bugün
 * @param {object|null} opts.holiday
 * @param {number} opts.nowMin
 * @param {Array} [opts.myEntries] - öğrencinin kendi haftalık programı (opsiyonel)
 * @param {number} [opts.todayWeekdayIndex]
 */
function buildLiveClassroomRooms({
  classrooms,
  todayEntries,
  todayEvents,
  holiday,
  nowMin,
  myEntries,
  todayWeekdayIndex,
}) {
  const roomNames = new Set(classrooms.map((c) => formatClassroomRecord(c)).filter(Boolean));
  for (const e of todayEntries) {
    const n = String(e.classroom || "").trim();
    if (n && n !== "-") roomNames.add(n);
  }
  for (const ev of todayEvents) {
    const n = String(ev.location || "").trim();
    if (n) roomNames.add(n);
  }

  const myList = myEntries || [];
  const myToday =
    todayWeekdayIndex != null
      ? myList.filter((e) => (e.weekdayIndex ?? weekdayIndexFromLabel(e.dayOfWeek)) === todayWeekdayIndex)
      : myList;

  const rooms = Array.from(roomNames).map((name) => {
    const entries = todayEntries.filter((e) => roomNamesMatch(e.classroom, name));
    const eventsRaw = todayEvents.filter((ev) => roomNamesMatch(ev.location, name));
    const occupancy = buildOccupancyForRoom(entries, eventsRaw);
    const computed = holiday
      ? { status: "holiday", current: null, next: null }
      : computeRoomStatus(occupancy, nowMin);
    const hourlySlots = holiday ? [] : buildHourlySlots(occupancy);
    const meta = classrooms.find((c) => roomNamesMatch(formatClassroomRecord(c), name));

    const lessonsToday = entries.map(mapLessonRow);
    const myLessonsToday = myToday
      .filter((e) => roomNamesMatch(e.classroom, name))
      .map(mapLessonRow);
    const weeklyLessons = myList
      .filter((e) => roomNamesMatch(e.classroom, name))
      .map((e) => ({
        id: e.id,
        dayOfWeek: e.dayOfWeek,
        weekdayIndex: e.weekdayIndex,
        timeSlot: e.timeSlot,
        courseName: e.courseName,
        courseCode: e.courseCode,
      }));

    const timelineBusyRatio = hourlySlots.length
      ? hourlySlots.filter((s) => s.status === "busy").length / hourlySlots.length
      : 0;

    return {
      name,
      building: meta?.building || null,
      room: meta?.room || null,
      floorLabel: parseFloorFromClassroom(meta),
      capacity: meta?.capacity ?? null,
      statusLabel: holiday ? "Resmi tatil — ders yok" : formatSmartStatusLabel(computed, holiday),
      timelineBusyRatio,
      hourlySlots,
      occupancy: occupancy.map((o) => ({
        kind: o.kind,
        timeText: o.timeText,
        title: o.title,
        subtitle: o.subtitle,
        startMin: o.startMin,
        endMin: o.endMin,
      })),
      computed,
      freeWindowHint: holiday ? null : freeWindowHint(occupancy, nowMin),
      department: meta?.department?.name || null,
      faculty: meta?.department?.faculty?.name || null,
      scheduleCount: entries.length,
      eventCount: eventsRaw.length,
      lessonsToday,
      myLessonsToday,
      weeklyLessons,
      hasMyLessonToday: myLessonsToday.length > 0,
      todayEvents: eventsRaw.map((ev) => ({
        id: ev.id,
        title: ev.title,
        date: ev.date,
        category: ev.category,
      })),
    };
  });

  rooms.sort((a, b) => {
    const sa = a.computed.status === "busy" ? 0 : 1;
    const sb = b.computed.status === "busy" ? 0 : 1;
    if (sa !== sb) return sa - sb;
    return a.name.localeCompare(b.name, "tr");
  });

  return rooms;
}

function freeWindowHint(occupancy, nowMin) {
  if (!occupancy.length) return "Bugün bu salonda program kaydı yok.";
  const sorted = [...occupancy].sort((a, b) => a.startMin - b.startMin);
  const current = sorted.find((s) => nowMin >= s.startMin && nowMin < s.endMin);
  if (current) return null;
  const next = sorted.find((s) => s.startMin > nowMin);
  if (next) return `${formatMinHM(nowMin)} – ${formatMinHM(next.startMin)} arası boş`;
  const last = sorted[sorted.length - 1];
  if (nowMin >= last.endMin) return `Son etkinlik ${formatMinHM(last.endMin)} itibarıyla bitti; şu an boş.`;
  return `${formatMinHM(nowMin)} – ${formatMinHM(last.startMin)} arası boş`;
}

module.exports = {
  formatClassroomRecord,
  resolveUserFacultyId,
  loadUserContext,
  loadStudentScheduleEntries,
  loadFacultyTodayEntries,
  buildOccupancyForRoom,
  computeRoomStatus,
  mapScheduleEntry,
  buildHourlySlots,
  buildLiveClassroomRooms,
  formatSmartStatusLabel,
  findNextFacultyClassConflict,
  roomNamesMatch,
  freeWindowHint,
};
