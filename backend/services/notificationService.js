const admin = require("../config/firebase-config");

const sendAnnouncementNotification = async ({ title, content }) => {
  if (!admin?.messaging) {
    return;
  }

  await admin.messaging().send({
    topic: "all-users",
    notification: {
      title: `New Announcement: ${title}`,
      body: content,
    },
    data: {
      type: "announcement",
      title,
      content,
    },
  });
};

module.exports = {
  sendAnnouncementNotification,
};
