const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

async function getTokensForUser(userId) {
  const rows = await prisma.pushDeviceToken.findMany({
    where: { userId: Number(userId) },
    select: { token: true },
  });
  return rows.map((r) => r.token).filter(Boolean);
}

/**
 * Expo Push API ile kullanıcıya bildirim gönderir.
 * @param {number} userId
 * @param {{ title: string, body: string, data?: object }} payload
 */
async function sendPushToUser(userId, { title, body, data }) {
  const tokens = await getTokensForUser(userId);
  if (!tokens.length) return { sent: 0 };

  const messages = tokens.map((to) => ({
    to,
    sound: "default",
    title: String(title || "Smart Campus").slice(0, 120),
    body: String(body || "").slice(0, 240),
    data: data || {},
    priority: "high",
    channelId: "default",
  }));

  let sent = 0;
  const chunkSize = 100;
  for (let i = 0; i < messages.length; i += chunkSize) {
    const chunk = messages.slice(i, i + chunkSize);
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(chunk),
      });
      if (res.ok) {
        sent += chunk.length;
      }
    } catch (err) {
      console.warn("Expo push gönderilemedi:", err?.message || err);
    }
  }
  return { sent };
}

module.exports = { sendPushToUser, getTokensForUser };
