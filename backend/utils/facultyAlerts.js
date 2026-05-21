const { PrismaClient } = require("@prisma/client");
const { parseTimeSlotRange } = require("./scheduleValidation");
const { roomNamesMatch } = require("./classroomAvailability");
const { createAppNotification } = require("./appNotifications");

const prisma = new PrismaClient();

function eventRange(ev) {
  const d = new Date(ev.date);
  const start = d.getHours() * 60 + d.getMinutes();
  const end = Math.min(start + 90, 22 * 60);
  return { start, end };
}

async function createFacultyAlertIfNew({ userId, alertType, title, message, classroom, relatedEventId, suggestedClassroom }) {
  const since = new Date(Date.now() - 6 * 60 * 60 * 1000);
  const dup = await prisma.facultyAlert.findFirst({
    where: {
      userId,
      alertType,
      classroom: classroom || undefined,
      relatedEventId: relatedEventId || undefined,
      createdAt: { gte: since },
    },
  });
  if (dup) return dup;

  return prisma.facultyAlert.create({
    data: {
      userId,
      alertType,
      title,
      message,
      classroom: classroom || null,
      relatedEventId: relatedEventId || null,
      suggestedClassroom: suggestedClassroom || null,
    },
  });
}

/** Etkinlik oluşturulunca o saatte dersi olan akademisyenlere uyarı. */
async function notifyFacultyOnEventCreated(event) {
  const evDate = new Date(event.date);
  const jsDay = evDate.getDay();
  const TR = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
  const dayLabel = TR[jsDay];
  const weekdayIndex = jsDay === 0 ? 7 : jsDay;
  const evRange = eventRange(event);
  const location = String(event.location || "").trim();

  const entries = await prisma.courseScheduleEntry.findMany({
    where: { weekdayIndex, cancelledAt: null },
    include: {
      programClass: {
        include: {
          department: true,
        },
      },
    },
  });

  for (const entry of entries) {
    const slot = parseTimeSlotRange(entry.timeSlot);
    if (!slot || !evRange) continue;
    if (!(slot.start < evRange.end && evRange.start < slot.end)) continue;
    if (!roomNamesMatch(entry.classroom, location)) continue;

    const instructor = String(entry.instructor || "").trim();
    if (!instructor) continue;

    const users = await prisma.user.findMany({
      where: { role: "FACULTY", name: { contains: instructor } },
      select: { id: true, name: true },
      take: 3,
    });

    for (const u of users) {
      await createFacultyAlertIfNew({
        userId: u.id,
        alertType: "EVENT_ROOM_CONFLICT",
        title: "Dersliğinizde etkinlik var",
        message: `${dayLabel} ${entry.timeSlot} — ${entry.classroom} sınıfında "${event.title}" etkinliği planlandı. Sıradaki dersiniz için boş bir sınıf seçip duyuru ile öğrencilerinize bildirin.`,
        classroom: entry.classroom,
        relatedEventId: event.id,
        suggestedClassroom: null,
      });
      createAppNotification({
        userId: u.id,
        type: "FACULTY_ALERT",
        title: "Dersliğinizde etkinlik var",
        body: `${entry.classroom} — ${event.title}`,
        linkKind: "classrooms",
        linkId: event.id,
      }).catch(() => {});
    }
  }
}

module.exports = {
  createFacultyAlertIfNew,
  notifyFacultyOnEventCreated,
};
