const { createAppNotification } = require("./appNotifications");

/**
 * Yönetici duyurusu: varsayılan olarak tüm akademisyenlere uygulama içi bildirim.
 * Okul geneli (SCHOOL) ise öğrencilere de gider.
 */
async function dispatchAnnouncementNotifications(prisma, {
  announcementId,
  title,
  content,
  audienceScope,
  programClassIds = [],
  userIds = [],
  authorRole,
}) {
  if (authorRole !== "ADMIN") return { sent: 0 };

  const recipientIds = new Set();

  const recipients = [];

  const faculty = await prisma.user.findMany({
    where: { role: "FACULTY" },
    select: { id: true, role: true },
  });
  for (const f of faculty) {
    if (!recipientIds.has(f.id)) {
      recipientIds.add(f.id);
      recipients.push(f);
    }
  }

  if (audienceScope === "SCHOOL") {
    const students = await prisma.user.findMany({
      where: { role: "STUDENT" },
      select: { id: true, role: true },
      take: 5000,
    });
    for (const s of students) {
      if (!recipientIds.has(s.id)) {
        recipientIds.add(s.id);
        recipients.push(s);
      }
    }
  } else {
    if (programClassIds.length) {
      const classStudents = await prisma.user.findMany({
        where: { role: "STUDENT", programClassId: { in: programClassIds } },
        select: { id: true, role: true },
        take: 5000,
      });
      for (const s of classStudents) {
        if (!recipientIds.has(s.id)) {
          recipientIds.add(s.id);
          recipients.push(s);
        }
      }
    }
    if (userIds.length) {
      const picked = await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, role: true },
      });
      for (const u of picked) {
        if (!recipientIds.has(u.id)) {
          recipientIds.add(u.id);
          recipients.push(u);
        }
      }
    }
  }

  const notifTitle = String(title || "Yeni duyuru").trim().slice(0, 200);
  const notifBody = String(content || "").trim().slice(0, 220);

  const chunkSize = 25;
  for (let i = 0; i < recipients.length; i += chunkSize) {
    const chunk = recipients.slice(i, i + chunkSize);
    await Promise.all(
      chunk.map((u) =>
        createAppNotification({
          userId: u.id,
          type: "ANNOUNCEMENT",
          title: notifTitle,
          body: notifBody || "Yönetim duyurusu — detay için duyurulara bakın.",
          linkKind: "announcements",
          linkId: announcementId,
          senderRole: "ADMIN",
          targetRole: u.role,
        })
      )
    );
  }

  return { sent: recipients.length, facultyCount: faculty.length };
}

module.exports = { dispatchAnnouncementNotifications };
