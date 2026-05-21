/**
 * Demo / seed hesapları için kullanıcı başına benzersiz şifre (giriş doğrulamasına uygun).
 * Export: scripts/export-demo-accounts.js — aynı fonksiyonlar.
 */

function studentPassword(index) {
  const n = Number(index);
  if (!Number.isFinite(n) || n < 1) return "Stu!DemoMain9";
  const tail = String((n * 7919 + 1027) % 10000).padStart(4, "0");
  return `Ogr${String(n).padStart(4, "0")}#${tail}`;
}

function facultyPasswordFromEmail(email) {
  const e = String(email || "").trim().toLowerCase();
  if (!e) return "Fac!DemoMain9";

  if (e === "admin@smartcampus.local") return "Adm!HKU2026x1";
  if (e === "student@smartcampus.local") return "Stu!DemoMain9";
  if (e === "faculty@smartcampus.local") return "Fac!DemoMain9";

  const extra = e.match(/^faculty(\d)@smartcampus\.local$/);
  if (extra) return `Fac!Demo${extra[1]}HKU9`;

  const fac = e.match(/^fac(\d{4})@fac\.hku\.local$/);
  if (fac) {
    const n = Number(fac[1]);
    const tail = String((n * 4177 + 89) % 10000).padStart(4, "0");
    return `Hoc${fac[1]}#${tail}`;
  }

  const pool = e.match(/^fpool-f(\d+)-s(\d+)@fac\.hku\.local$/);
  if (pool) {
    const f = Number(pool[1]);
    const s = Number(pool[2]);
    const tail = String((f * 100 + s) * 13 % 10000).padStart(4, "0");
    return `Fpl${f}s${s}#${tail}`;
  }

  let h = 0;
  for (let i = 0; i < e.length; i += 1) h = (h * 31 + e.charCodeAt(i)) % 10000;
  return `Fac!${String(h).padStart(4, "0")}HKU9`;
}

function passwordForLogin(login, roleHint) {
  const id = String(login || "").trim();
  const lower = id.toLowerCase();

  const ogr = lower.match(/^ogr(\d{4})@bulk\.hku\.local$/);
  if (ogr) return studentPassword(Number(ogr[1]));

  const sn = id.match(/^HKU-(\d{6})$/i);
  if (sn) return studentPassword(Number(sn[1]));

  if (lower.includes("@")) {
    return facultyPasswordFromEmail(lower);
  }

  if (roleHint === "STUDENT") return studentPassword(1);
  return facultyPasswordFromEmail(lower);
}

module.exports = {
  studentPassword,
  facultyPasswordFromEmail,
  passwordForLogin,
  demoAdminPassword: () => facultyPasswordFromEmail("admin@smartcampus.local"),
  demoStudentPassword: () => facultyPasswordFromEmail("student@smartcampus.local"),
  demoFacultyPassword: () => facultyPasswordFromEmail("faculty@smartcampus.local"),
};
