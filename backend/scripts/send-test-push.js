/**
 * Örnek push gönderimi (development build token gerekir).
 * Kullanım: node scripts/send-test-push.js grade <ExponentPushToken[...]>
 * Senaryolar: grade | meeting | emergency
 */
require("dotenv").config();
const { TEST_PAYLOADS } = require("../utils/pushPayload");

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

async function main() {
  const scenario = (process.argv[2] || "grade").toLowerCase();
  const token = process.argv[3];
  if (!token) {
    console.error("Kullanım: node scripts/send-test-push.js <grade|meeting|emergency> <ExponentPushToken[...]>");
    process.exit(1);
  }

  const builders = {
    grade: TEST_PAYLOADS.gradeReleasedStudent,
    meeting: TEST_PAYLOADS.meetingRequestAcademician,
    emergency: TEST_PAYLOADS.campusEmergencyBroadcast,
  };
  const build = builders[scenario];
  if (!build) {
    console.error("Senaryo: grade | meeting | emergency");
    process.exit(1);
  }

  const message = build(token);
  const res = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify([message]),
  });
  const json = await res.json();
  console.log(JSON.stringify(json, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
