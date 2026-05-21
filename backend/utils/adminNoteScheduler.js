const { PrismaClient } = require("@prisma/client");
const { createAppNotification } = require("./appNotifications");

const prisma = new PrismaClient();

/** Zamanı gelen yönetici notları için uygulama içi bildirim üretir. */
async function processDueAdminNotes() {
  const now = new Date();
  const due = await prisma.adminDailyNote.findMany({
    where: {
      notifiedAt: null,
      completedAt: null,
      scheduledAt: { lte: now },
    },
    take: 50,
    orderBy: { scheduledAt: "asc" },
  });

  for (const note of due) {
    await createAppNotification({
      userId: note.userId,
      type: "ADMIN_NOTE",
      title: "Günlük not hatırlatması",
      body: `${note.title}${note.body ? ` — ${note.body}` : ""}`,
      linkKind: "admin_notes",
      linkId: note.id,
    });
    await prisma.adminDailyNote.update({
      where: { id: note.id },
      data: { notifiedAt: now },
    });
  }

  return due.length;
}

module.exports = { processDueAdminNotes };
