const { PrismaClient } = require("@prisma/client");
const { createAppNotification } = require("./appNotifications");
const { getMessagingStudentsForFaculty } = require("./studentMessagingInstructors");

const prisma = new PrismaClient();

const BULK_TARGETS = {
  ALL_STUDENTS: "ALL_STUDENTS",
  ALL_FACULTY: "ALL_FACULTY",
  MY_STUDENTS: "MY_STUDENTS",
};

const userPublic = {
  id: true,
  name: true,
  email: true,
  role: true,
  studentNumber: true,
};

function bulkPickerOption(target, name, role) {
  return {
    id: `bulk:${target}`,
    bulkTarget: target,
    isBulk: true,
    name,
    role,
    email: "",
    studentNumber: null,
  };
}

async function getAdminUsers() {
  return prisma.user.findMany({
    where: { role: "ADMIN" },
    select: userPublic,
    orderBy: { id: "asc" },
    take: 20,
  });
}

/** Alıcı seçim listesi: toplu + tekil */
async function buildRecipientOptionsForRole(role, userId, q = "") {
  const query = String(q || "").trim().toLowerCase();
  const filter = (u) => {
    if (!query) return true;
    const hay = [u.name, u.email, u.studentNumber, u.role]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(query);
  };

  const options = [];

  const bulkMatches = (label) => !query || label.toLowerCase().includes(query) || query.includes("toplu");

  if (role === "ADMIN") {
    if (bulkMatches("Tüm öğrenciler")) {
      options.push(bulkPickerOption(BULK_TARGETS.ALL_STUDENTS, "Tüm öğrenciler (toplu)", "STUDENT"));
    }
    if (bulkMatches("Tüm akademisyenler")) {
      options.push(bulkPickerOption(BULK_TARGETS.ALL_FACULTY, "Tüm akademisyenler (toplu)", "FACULTY"));
    }
    const users = await prisma.user.findMany({
      where: { NOT: { id: userId }, OR: [{ role: "STUDENT" }, { role: "FACULTY" }] },
      select: userPublic,
      orderBy: [{ role: "asc" }, { name: "asc" }],
      take: 400,
    });
    options.push(...users.filter(filter));
    return options;
  }

  if (role === "FACULTY") {
    if (bulkMatches("Tüm öğrencilerim")) {
      options.push(bulkPickerOption(BULK_TARGETS.MY_STUDENTS, "Tüm öğrencilerim (sınıflarım — toplu)", "STUDENT"));
    }
    const admins = await getAdminUsers();
    for (const a of admins) {
      if (a.id !== userId && filter(a)) {
        options.push({ ...a, isBulk: false });
      }
    }
    const students = await getMessagingStudentsForFaculty(userId);
    options.push(...students.filter(filter));
    return options;
  }

  if (role === "STUDENT") {
    const { getMessagingFacultyForStudentUser } = require("./studentMessagingInstructors");
    const faculty = await getMessagingFacultyForStudentUser(userId);
    return faculty.filter(filter);
  }

  return [];
}

async function resolveBulkRecipients(senderRole, senderId, bulkTarget) {
  const target = String(bulkTarget || "").trim();
  if (!Object.values(BULK_TARGETS).includes(target)) return [];

  if (senderRole === "ADMIN") {
    if (target === BULK_TARGETS.ALL_STUDENTS) {
      return prisma.user.findMany({
        where: { role: "STUDENT", NOT: { id: senderId } },
        select: { id: true, role: true, name: true },
        take: 3000,
      });
    }
    if (target === BULK_TARGETS.ALL_FACULTY) {
      return prisma.user.findMany({
        where: { role: "FACULTY", NOT: { id: senderId } },
        select: { id: true, role: true, name: true },
        take: 500,
      });
    }
  }

  if (senderRole === "FACULTY" && target === BULK_TARGETS.MY_STUDENTS) {
    const list = await getMessagingStudentsForFaculty(senderId);
    return list.map((u) => ({ id: u.id, role: u.role, name: u.name }));
  }

  return [];
}

async function sendOneFeedbackMessage({ senderId, senderName, recipient, title, message }) {
  const created = await prisma.feedback.create({
    data: {
      userId: senderId,
      recipientUserId: recipient.id,
      title: String(title).trim().slice(0, 200),
      message: String(message).trim().slice(0, 8000),
      parentId: null,
      threadRootId: null,
    },
  });
  await prisma.feedback.update({
    where: { id: created.id },
    data: { threadRootId: created.id },
  });

  const toFaculty = recipient.role === "FACULTY";
  const toAdmin = recipient.role === "ADMIN";
  createAppNotification({
    userId: recipient.id,
    type: "MESSAGE",
    title: toFaculty
      ? "Yeni bir mesajınız var"
      : toAdmin
        ? "Yönetim mesajı"
        : `${senderName || "Öğretim üyesi"} size mesaj gönderdi`,
    body: toFaculty
      ? `${senderName || "Gönderen"}: ${String(title).trim().slice(0, 120)}`
      : String(message).trim().slice(0, 220),
    linkKind: "feedback",
    linkId: created.id,
  }).catch(() => {});

  return created;
}

async function sendFeedbackBroadcast({ senderId, senderRole, recipients, title, message }) {
  const sender = await prisma.user.findUnique({
    where: { id: senderId },
    select: { name: true },
  });
  const senderName = sender?.name || "Gönderen";
  let sent = 0;
  const chunkSize = 40;
  for (let i = 0; i < recipients.length; i += chunkSize) {
    const chunk = recipients.slice(i, i + chunkSize);
    const results = await Promise.all(
      chunk.map(async (recipient) => {
        if (!recipient?.id || recipient.id === senderId) return 0;
        await sendOneFeedbackMessage({
          senderId,
          senderName,
          recipient,
          title,
          message,
        });
        return 1;
      })
    );
    sent += results.reduce((a, b) => a + b, 0);
  }
  return sent;
}

module.exports = {
  BULK_TARGETS,
  bulkPickerOption,
  buildRecipientOptionsForRole,
  resolveBulkRecipients,
  sendOneFeedbackMessage,
  sendFeedbackBroadcast,
};
