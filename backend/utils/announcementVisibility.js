/**
 * Duyuru görünürlüğü: SCHOOL = herkes; TARGETED = audiences ile sınıf/kişi.
 * Etkinlikler (Event) her zaman okul genelinde kalır — bu dosya yalnızca duyuru içindir.
 */

function isAnnouncementVisible(announcement, viewer) {
  if (!announcement || !viewer) return false;

  const scope = announcement.audienceScope || "TARGETED";
  if (scope === "SCHOOL") return true;
  if (viewer.role === "ADMIN") return true;
  if (viewer.role === "FACULTY" && announcement.author?.role === "ADMIN") return true;
  if (announcement.authorId === viewer.id) return true;

  const audiences = announcement.audiences || [];
  if (audiences.length === 0 && announcement.author?.role === "ADMIN") {
    return true;
  }

  for (const a of audiences) {
    if (a.userId && Number(a.userId) === Number(viewer.id)) return true;
    if (
      a.programClassId &&
      viewer.programClassId &&
      Number(a.programClassId) === Number(viewer.programClassId)
    ) {
      return true;
    }
  }

  return false;
}

function normalizeAudiencePayload(body) {
  const programClassIds = Array.isArray(body.programClassIds)
    ? body.programClassIds.map(Number).filter((n) => Number.isFinite(n) && n > 0)
    : [];
  const userIds = Array.isArray(body.userIds)
    ? body.userIds.map(Number).filter((n) => Number.isFinite(n) && n > 0)
    : [];
  const audienceScope =
    body.audienceScope === "SCHOOL" ? "SCHOOL" : "TARGETED";
  return { programClassIds, userIds, audienceScope };
}

function buildAudienceCreateRows(programClassIds, userIds) {
  const rows = [];
  const seenPc = new Set();
  const seenUser = new Set();
  for (const programClassId of programClassIds) {
    if (seenPc.has(programClassId)) continue;
    seenPc.add(programClassId);
    rows.push({ programClassId, userId: null });
  }
  for (const userId of userIds) {
    if (seenUser.has(userId)) continue;
    seenUser.add(userId);
    rows.push({ programClassId: null, userId });
  }
  return rows;
}

module.exports = {
  isAnnouncementVisible,
  normalizeAudiencePayload,
  buildAudienceCreateRows,
};
