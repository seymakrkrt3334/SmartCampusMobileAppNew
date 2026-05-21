const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const STUDENT_NO_RE = /^HKU-\d{6}$/i;
const NAME_RE = /^[\p{L}\p{M}\s'.-]{2,100}$/u;

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function validateEmail(email) {
  const value = normalizeEmail(email);
  if (!value) {
    return { ok: false, message: "E-posta adresi zorunludur." };
  }
  if (value.length > 254) {
    return { ok: false, message: "E-posta adresi çok uzun." };
  }
  if (!EMAIL_RE.test(value)) {
    return {
      ok: false,
      message: "Geçerli bir e-posta girin (örnek: ad.soyad@hku.edu.tr).",
    };
  }
  return { ok: true, value };
}

function validatePassword(password) {
  const value = String(password || "")
    .replace(/^\uFEFF/, "")
    .trim();
  if (!value) {
    return { ok: false, message: "Şifre zorunludur." };
  }
  if (value.length < 8) {
    return { ok: false, message: "Şifre en az 8 karakter olmalı." };
  }
  if (value.length > 128) {
    return { ok: false, message: "Şifre en fazla 128 karakter olabilir." };
  }
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(value) || !/\d/.test(value)) {
    return { ok: false, message: "Şifre en az bir harf ve bir rakam içermeli." };
  }
  return { ok: true, value };
}

function validateName(name) {
  const value = String(name || "").trim().replace(/\s+/g, " ");
  if (!value) {
    return { ok: false, message: "Ad soyad zorunludur." };
  }
  if (!NAME_RE.test(value)) {
    return { ok: false, message: "Ad soyad en az 2 karakter olmalı (yalnızca harf ve boşluk)." };
  }
  return { ok: true, value };
}

function validateStudentNumber(raw) {
  const value = String(raw || "").trim().toUpperCase();
  if (!STUDENT_NO_RE.test(value)) {
    return {
      ok: false,
      message: "Öğrenci numarası HKU-000001 formatında olmalıdır.",
    };
  }
  return { ok: true, value };
}

/** staffMode: yalnızca e-posta; öğrenci: e-posta veya HKU numarası */
function validateLoginIdentifier(raw, { staffMode = false } = {}) {
  const id = String(raw || "").trim();
  if (!id) {
    return { ok: false, message: "Kullanıcı adı veya e-posta zorunludur." };
  }

  if (staffMode) {
    if (!id.includes("@")) {
      return {
        ok: false,
        message: "Personel girişi yalnızca kurumsal e-posta ile yapılır.",
      };
    }
    const emailCheck = validateEmail(id);
    if (!emailCheck.ok) return emailCheck;
    return { ok: true, loginField: emailCheck.value, kind: "email" };
  }

  if (id.includes("@")) {
    const emailCheck = validateEmail(id);
    if (!emailCheck.ok) return emailCheck;
    return { ok: true, loginField: emailCheck.value, kind: "email" };
  }

  const snCheck = validateStudentNumber(id);
  if (!snCheck.ok) return snCheck;
  return { ok: true, loginField: snCheck.value, kind: "studentNumber" };
}

function stripBotFields(body) {
  if (!body || typeof body !== "object") return body;
  const { _hp, _ts, ...rest } = body;
  return rest;
}

module.exports = {
  EMAIL_RE,
  STUDENT_NO_RE,
  normalizeEmail,
  validateEmail,
  validatePassword,
  validateName,
  validateStudentNumber,
  validateLoginIdentifier,
  stripBotFields,
};
