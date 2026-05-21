const { PrismaClient } = require("@prisma/client");
const { createAppNotification } = require("../utils/appNotifications");
const {
  studentMayMessageFaculty,
  getMessagingStudentsForFaculty,
} = require("../utils/studentMessagingInstructors");
const {
  buildRecipientOptionsForRole,
  resolveBulkRecipients,
  sendOneFeedbackMessage,
  sendFeedbackBroadcast,
} = require("../utils/feedbackMessaging");

const prisma = new PrismaClient();
const allowedStatuses = ["PENDING", "REVIEWING", "RESOLVED"];

const userPublic = {
  id: true,
  name: true,
  email: true,
  role: true,
};

function messagingAllowed(senderRole, recipientRole) {
  if (senderRole === "STUDENT") {
    return recipientRole === "FACULTY";
  }
  if (senderRole === "FACULTY") {
    return recipientRole === "ADMIN" || recipientRole === "STUDENT";
  }
  if (senderRole === "ADMIN") {
    return recipientRole === "STUDENT" || recipientRole === "FACULTY";
  }
  return false;
}

async function resolveRecipientFromInput(recipientUserId, recipientLogin) {
  const rid = Number(recipientUserId);
  if (Number.isInteger(rid) && rid > 0) {
    return prisma.user.findUnique({
      where: { id: rid },
      select: { id: true, role: true, name: true, email: true, studentNumber: true },
    });
  }

  const login = String(recipientLogin || "").trim();
  if (!login) return null;
  const variants = [...new Set([login, login.toLowerCase(), login.toUpperCase()])];

  const byEmail = await prisma.user.findFirst({
    where: { email: { in: variants } },
    select: { id: true, role: true, name: true, email: true, studentNumber: true },
  });
  if (byEmail) return byEmail;

  const byStudentNo = await prisma.user.findFirst({
    where: { studentNumber: { in: variants } },
    select: { id: true, role: true, name: true, email: true, studentNumber: true },
  });
  if (byStudentNo) return byStudentNo;

  const byName = await prisma.user.findFirst({
    where: { name: { in: variants } },
    select: { id: true, role: true, name: true, email: true, studentNumber: true },
    orderBy: { id: "asc" },
  });
  return byName;
}

/** Yeni mesaj: gönderen → alıcı rol eşlemesi */
const createFeedback = async (req, res) => {
  try {
    const { title, message, recipientUserId, recipientLogin, recipientTarget } = req.body;
    const userId = req.user.id;
    const senderRole = req.user.role;

    if (!title || !message) {
      return res.status(400).json({
        message: "Başlık ve mesaj zorunludur.",
      });
    }

    const bulkTarget = String(recipientTarget || "").trim();
    if (bulkTarget) {
      const recipients = await resolveBulkRecipients(senderRole, userId, bulkTarget);
      if (!recipients.length) {
        return res.status(400).json({ message: "Toplu gönderim için alıcı bulunamadı." });
      }
      const sent = await sendFeedbackBroadcast({
        senderId: userId,
        senderRole,
        recipients,
        title,
        message,
      });
      return res.status(201).json({
        message: `${sent} kişiye mesaj gönderildi.`,
        bulk: true,
        sentCount: sent,
      });
    }

    const recipient = await resolveRecipientFromInput(recipientUserId, recipientLogin);
    if (!recipient) {
      return res.status(400).json({
        message:
          "Alıcı seçilmedi veya bulunamadı. 'Kime' listesinden seçin ya da e-posta / öğrenci no / tam isim girin.",
      });
    }

    if (recipient.id === userId) {
      return res.status(400).json({ message: "Kendinize mesaj gönderemezsiniz." });
    }

    if (senderRole === "STUDENT" && recipient.role === "ADMIN") {
      return res.status(403).json({
        message: "Yöneticiye mesaj gönderilemez. Yalnızca dersinizin öğretim üyesini seçin.",
      });
    }

    if (!messagingAllowed(senderRole, recipient.role)) {
      return res.status(403).json({
        message:
          "Bu kullanıcıya mesaj gönderemezsiniz. Öğrenci → öğretmen; öğretmen → öğrenci veya yönetici; yönetici → öğrenci veya öğretmen.",
      });
    }

    if (senderRole === "FACULTY" && recipient.role === "STUDENT") {
      const allowedStudents = await getMessagingStudentsForFaculty(userId);
      if (!allowedStudents.some((s) => s.id === recipient.id)) {
        return res.status(403).json({
          message: "Bu öğrenciye mesaj gönderemezsiniz. Yalnızca atandığınız sınıflardaki öğrencilere yazabilirsiniz.",
        });
      }
    }

    if (senderRole === "STUDENT" && recipient.role === "FACULTY") {
      const ok = await studentMayMessageFaculty(userId, recipient.id);
      if (!ok) {
        return res.status(403).json({
          message:
            "Bu öğretim üyesine mesaj gönderemezsiniz. Yalnızca ders programınızdaki öğretim üyelerine yazabilirsiniz.",
        });
      }
    }

    const sender = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    const created = await sendOneFeedbackMessage({
      senderId: userId,
      senderName: sender?.name,
      recipient,
      title,
      message,
    });

    const feedback = await prisma.feedback.findUnique({
      where: { id: created.id },
      include: { user: { select: userPublic }, recipient: { select: userPublic } },
    });

    return res.status(201).json({
      message: "Mesaj gönderildi.",
      feedback,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Mesaj oluşturulamadı.",
      error: error.message,
    });
  }
};

/** Konuşmada yanıt: parent mesajda taraf olan kullanıcı */
const replyToFeedback = async (req, res) => {
  try {
    const { parentId, message } = req.body;
    const me = req.user.id;
    const pid = Number(parentId);
    if (!Number.isInteger(pid) || pid < 1) {
      return res.status(400).json({ message: "Geçerli parentId gerekli." });
    }
    if (!message || !String(message).trim()) {
      return res.status(400).json({ message: "Yanıt metni zorunludur." });
    }

    const parent = await prisma.feedback.findUnique({
      where: { id: pid },
      select: {
        id: true,
        userId: true,
        recipientUserId: true,
        threadRootId: true,
        title: true,
      },
    });

    if (!parent) {
      return res.status(404).json({ message: "Üst mesaj bulunamadı." });
    }

    const isParticipant = parent.userId === me || parent.recipientUserId === me;
    if (!isParticipant) {
      return res.status(403).json({ message: "Bu konuşmaya yanıt yazma yetkiniz yok." });
    }

    const other =
      parent.userId === me ? parent.recipientUserId : parent.userId;
    if (!other) {
      return res.status(400).json({
        message: "Eski kayıtta alıcı yok; yeni konuşma başlatın (alıcı seçerek).",
      });
    }

    const rootId = parent.threadRootId || parent.id;
    const replyTitle = `Re: ${String(parent.title || "Mesaj").slice(0, 100)}`;

    const created = await prisma.feedback.create({
      data: {
        userId: me,
        recipientUserId: other,
        parentId: parent.id,
        threadRootId: rootId,
        title: replyTitle.slice(0, 200),
        message: String(message).trim().slice(0, 8000),
      },
    });

    const feedback = await prisma.feedback.findUnique({
      where: { id: created.id },
      include: { user: { select: userPublic }, recipient: { select: userPublic } },
    });

    const sender = await prisma.user.findUnique({
      where: { id: me },
      select: { name: true },
    });
    const otherUser = await prisma.user.findUnique({
      where: { id: other },
      select: { role: true },
    });
    if (otherUser?.role === "STUDENT") {
      createAppNotification({
        userId: other,
        type: "MESSAGE",
        title: `Hocanız ${sender?.name || "Öğretim üyesi"} mesajınızı yanıtladı`,
        body: String(message).trim().slice(0, 220),
        linkKind: "feedback",
        linkId: created.id,
      }).catch(() => {});
    } else if (otherUser?.role === "FACULTY") {
      createAppNotification({
        userId: other,
        type: "MESSAGE",
        title: "Yeni bir mesajınız var",
        body: `${sender?.name || "Öğrenci"}: ${String(message).trim().slice(0, 200)}`,
        linkKind: "feedback",
        linkId: created.id,
      }).catch(() => {});
    } else {
      createAppNotification({
        userId: other,
        type: "MESSAGE",
        title: replyTitle.slice(0, 120),
        body: `${sender?.name || "Bir kullanıcı"}: ${String(message).trim().slice(0, 200)}`,
        linkKind: "feedback",
        linkId: created.id,
      }).catch(() => {});
    }

    return res.status(201).json({
      message: "Yanıt gönderildi.",
      feedback,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Yanıt gönderilemedi.",
      error: error.message,
    });
  }
};

/** Rolüne göre mesaj gönderebileceği kullanıcılar (seçim listesi) */
const getRecipientOptions = async (req, res) => {
  try {
    const role = req.user.role;
    const me = req.user.id;
    const q = String(req.query.q || "")
      .trim()
      .toLowerCase();

    const nameEmailFilter = (u) => {
      if (!q) return true;
      return (
        String(u.name || "")
          .toLowerCase()
          .includes(q) ||
        String(u.email || "")
          .toLowerCase()
          .includes(q) ||
        String(u.studentNumber || "")
          .toLowerCase()
          .includes(q)
      );
    };

    const options = await buildRecipientOptionsForRole(role, me, q);
    const filtered = options.filter((u) => {
      if (u.isBulk) return nameEmailFilter({ ...u, email: u.name });
      return nameEmailFilter(u);
    });
    return res.status(200).json({ options: filtered });

    return res.status(403).json({ message: "Alıcı listesi bu rol için tanımlı değil." });
  } catch (error) {
    return res.status(500).json({
      message: "Alıcı listesi alınamadı.",
      error: error.message,
    });
  }
};

const getMyFeedbacks = async (req, res) => {
  try {
    const userId = req.user.id;
    const role = req.user.role;

    await prisma.feedback.updateMany({
      where: {
        recipientUserId: userId,
        status: "PENDING",
      },
      data: { status: "REVIEWING" },
    });

    const baseWhere = {
      OR: [{ userId }, { recipientUserId: userId }],
    };

    const feedbacks = await prisma.feedback.findMany({
      where: baseWhere,
      include: {
        user: { select: userPublic },
        recipient: { select: userPublic },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.status(200).json({
      feedbacks,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Mesajlar yüklenemedi.",
      error: error.message,
    });
  }
};

const getUnreadFeedbackCount = async (req, res) => {
  try {
    const userId = req.user.id;
    const unreadCount = await prisma.feedback.count({
      where: {
        recipientUserId: userId,
        status: "PENDING",
      },
    });
    return res.status(200).json({ unreadCount });
  } catch (error) {
    return res.status(500).json({
      message: "Okunmamış mesaj sayısı alınamadı.",
      error: error.message,
    });
  }
};

const getAllFeedbacks = async (req, res) => {
  try {
    const feedbacks = await prisma.feedback.findMany({
      include: {
        user: {
          select: userPublic,
        },
        recipient: { select: userPublic },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.status(200).json({
      feedbacks,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch all feedbacks.",
      error: error.message,
    });
  }
};

const updateFeedbackStatus = async (req, res) => {
  try {
    const feedbackId = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isInteger(feedbackId)) {
      return res.status(400).json({
        message: "Feedback id must be a valid number.",
      });
    }

    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Status must be one of: PENDING, REVIEWING, RESOLVED.",
      });
    }

    const existingFeedback = await prisma.feedback.findUnique({
      where: { id: feedbackId },
    });

    if (!existingFeedback) {
      return res.status(404).json({
        message: "Feedback not found.",
      });
    }

    const updatedFeedback = await prisma.feedback.update({
      where: { id: feedbackId },
      data: { status },
    });

    return res.status(200).json({
      message: "Feedback status updated successfully.",
      feedback: updatedFeedback,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to update feedback status.",
      error: error.message,
    });
  }
};

module.exports = {
  createFeedback,
  replyToFeedback,
  getRecipientOptions,
  getUnreadFeedbackCount,
  getMyFeedbacks,
  getAllFeedbacks,
  updateFeedbackStatus,
};
