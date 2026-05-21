/**
 * Profil fotoğrafı — Expo (expo-image-picker)
 * Galeri / kamera izinleri + FormData yükleme + base64 yedek.
 */

import { Alert, Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as SecureStore from "expo-secure-store";
import { API_BASE_URL } from "../config/apiBaseUrl";

export type PickedImage = {
  uri: string;
  mimeType: string;
  fileName: string;
  base64?: string | null;
};

export type AvatarUser = {
  id: number;
  name: string;
  avatarUrl?: string | null;
  [key: string]: unknown;
};

const MAX_BASE64_LEN = 480_000;

/** Adın ve soyadın ilk harfi (ör. Emre Kaya → EK). */
export function initialsFromName(name?: string | null): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0][0] || "";
    const last = parts[parts.length - 1][0] || "";
    return `${first}${last}`.toUpperCase();
  }
  return String(name || "?")
    .slice(0, 2)
    .toUpperCase();
}

export function resolveAvatarUri(avatarUrl?: string | null): string | null {
  const v = String(avatarUrl || "").trim();
  if (!v) return null;
  if (v.startsWith("data:") || v.startsWith("http://") || v.startsWith("https://")) return v;
  if (v.startsWith("/")) return `${API_BASE_URL.replace(/\/$/, "")}${v}`;
  return v;
}

/** Galeri izni (Expo). app.config.js → expo-image-picker plugin metinleri. */
export async function requestGalleryPermission(): Promise<boolean> {
  if (Platform.OS === "web") return true;
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status === "granted") return true;
  Alert.alert("İzin gerekli", "Profil fotoğrafı için galeriye erişim izni verin.");
  return false;
}

export async function requestCameraPermission(): Promise<boolean> {
  if (Platform.OS === "web") return true;
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status === "granted") return true;
  Alert.alert("İzin gerekli", "Profil fotoğrafı için kamera izni verin.");
  return false;
}

/**
 * Galeriden kare kırpılmış fotoğraf seçer.
 * İptal → null. Hata → Alert + null.
 */
export async function pickAvatarFromLibrary(): Promise<PickedImage | null> {
  try {
    const ok = await requestGalleryPermission();
    if (!ok) return null;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]) return null;

    const asset = result.assets[0];
    const uri = asset.uri;
    if (!uri) {
      Alert.alert("Hata", "Fotoğraf yolu alınamadı.");
      return null;
    }

    const mimeType =
      asset.mimeType && asset.mimeType.startsWith("image/") ? asset.mimeType : "image/jpeg";
    const ext = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";

    return {
      uri,
      mimeType,
      fileName: `avatar-${Date.now()}.${ext}`,
      base64: asset.base64 ?? null,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Galeri açılamadı.";
    Alert.alert("Hata", msg);
    return null;
  }
}

async function authToken(): Promise<string | null> {
  return SecureStore.getItemAsync("accessToken");
}

/**
 * FormData ile multipart yükleme (önerilen).
 * POST /api/auth/me/avatar — alan adı: avatar
 */
export async function uploadImageToServer(picked: PickedImage): Promise<AvatarUser | null> {
  const token = await authToken();
  if (!token) throw new Error("Oturum bulunamadı. Tekrar giriş yapın.");

  const formData = new FormData();
  formData.append("avatar", {
    uri: picked.uri,
    name: picked.fileName,
    type: picked.mimeType,
  } as unknown as Blob);

  const response = await fetch(`${API_BASE_URL}/api/auth/me/avatar`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.message || "Yükleme başarısız.");
  }
  return (data?.user as AvatarUser) || null;
}

/** Yedek: base64 data URL (küçük görseller / upload endpoint kapalıysa). */
export async function uploadAvatarAsBase64(picked: PickedImage): Promise<AvatarUser | null> {
  if (!picked.base64) throw new Error("Base64 verisi yok.");
  const dataUrl = `data:${picked.mimeType};base64,${picked.base64}`;
  if (dataUrl.length > MAX_BASE64_LEN) {
    throw new Error("Fotoğraf çok büyük. Daha küçük bir görsel seçin.");
  }

  const token = await authToken();
  const response = await fetch(`${API_BASE_URL}/api/auth/me/profile`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ avatarUrl: dataUrl }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.message || "Profil güncellenemedi.");
  return (data?.user as AvatarUser) || null;
}

/** Önce multipart, olmazsa base64. Sunucu mesajını iletir. */
export async function uploadAvatarSmart(picked: PickedImage): Promise<AvatarUser | null> {
  let multipartError = "Yükleme başarısız.";
  try {
    return await uploadImageToServer(picked);
  } catch (e) {
    multipartError = e instanceof Error ? e.message : multipartError;
  }
  try {
    return await uploadAvatarAsBase64(picked);
  } catch (e) {
    const base64Msg = e instanceof Error ? e.message : "Profil güncellenemedi.";
    throw new Error(
      base64Msg === "Profil güncellenemedi." && multipartError !== "Yükleme başarısız."
        ? `${base64Msg} (${multipartError})`
        : base64Msg
    );
  }
}

export async function removeAvatarOnServer(): Promise<AvatarUser | null> {
  const token = await authToken();
  const response = await fetch(`${API_BASE_URL}/api/auth/me/profile`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ avatarUrl: "" }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.message || "Kaldırılamadı.");
  return (data?.user as AvatarUser) || null;
}
