const { PrismaClient } = require("@prisma/client");
const { sendPushToUser } = require("../services/expoPushService");
const { buildPushData } = require("./pushPayload");

const prisma = new PrismaClient();

/**
 * @param {{
 *   userId: number,
 *   type?: string,
 *   title: string,
 *   body?: string,
 *   linkKind?: string|null,
 *   linkId?: number|null,
 *   senderRole?: string,
 *   targetRole?: string,
 *   screen?: string,
 *   params?: Record<string, string|number|boolean>,
 * }} input
 */
async function createAppNotification({
  userId,
  type,
  title,
  body,
  linkKind,
  linkId,
  senderRole,
  targetRole,
  screen,
  params,
}) {
  if (!userId || !title) return null;
  const row = await prisma.appNotification.create({
    data: {
      userId,
      type: type || "GENERAL",
      title: String(title).trim().slice(0, 200),
      body: String(body || "").trim().slice(0, 2000),
      linkKind: linkKind || null,
      linkId: linkId != null ? Number(linkId) : null,
    },
  });

  const pushData = buildPushData({
    type: row.type,
    senderRole,
    targetRole,
    screen,
    params,
    linkKind: row.linkKind,
    linkId: row.linkId,
    notificationId: row.id,
  });

  sendPushToUser(userId, {
    title: row.title,
    body: row.body,
    data: pushData,
  }).catch(() => {});

  return row;
}

module.exports = { createAppNotification };
