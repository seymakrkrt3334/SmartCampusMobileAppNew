const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const STUDENT_NO_RE = /^HKU-\d{6}$/i;

export function validateEmail(email) {
  const value = String(email || "").trim().toLowerCase();
  if (!value) return { ok: false, message: "E-posta adresi zorunludur." };
  if (!EMAIL_RE.test(value)) {
    return { ok: false, message: "Geçerli bir e-posta girin (örnek: ad.soyad@hku.edu.tr)." };
  }
  return { ok: true, value };
}

export function validatePassword(password) {
  const value = String(password || "").trim();
  if (!value) return { ok: false, message: "Şifre zorunludur." };
  if (value.length < 8) return { ok: false, message: "Şifre en az 8 karakter olmalı." };
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(value) || !/\d/.test(value)) {
    return { ok: false, message: "Şifre en az bir harf ve bir rakam içermeli." };
  }
  return { ok: true, value };
}

export function validateName(name) {
  const value = String(name || "").trim().replace(/\s+/g, " ");
  if (value.length < 2) return { ok: false, message: "Ad soyad en az 2 karakter olmalı." };
  return { ok: true, value };
}

export function validateLoginIdentifier(raw, { staffMode = false } = {}) {
  const id = String(raw || "").trim();
  if (!id) return { ok: false, message: "Kullanıcı adı veya şifre girin." };

  if (staffMode) {
    if (!id.includes("@")) {
      return { ok: false, message: "Personel girişi yalnızca kurumsal e-posta ile yapılır." };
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

  const sn = id.toUpperCase();
  if (!STUDENT_NO_RE.test(sn)) {
    return {
      ok: false,
      message: "Öğrenci e-postası veya HKU-000001 formatında öğrenci numarası girin.",
    };
  }
  return { ok: true, loginField: sn, kind: "studentNumber" };
}

export function authBotPayload(formOpenedAt) {
  return {
    _hp: "",
    _ts: formOpenedAt || Date.now(),
  };
}
