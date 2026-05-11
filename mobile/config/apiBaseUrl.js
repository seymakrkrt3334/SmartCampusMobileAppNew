/**
 * Expo Go / fiziksel cihazda backend'e baglanmak icin bilgisayarinin Wi-Fi IP'sini kullan.
 * mobile/.env icinde: EXPO_PUBLIC_API_URL=http://192.168.x.x:3000
 * Degisiklikten sonra Metro'yu durdurup tekrar baslat (Ctrl+C, sonra npm start).
 */
const raw = process.env.EXPO_PUBLIC_API_URL;

const normalized =
  typeof raw === "string" && raw.trim() ? raw.trim().replace(/\/$/, "") : "";

// Web / emülatör için localhost; telefonda mutlaka .env ile LAN IP ver.
export const API_BASE_URL = normalized || "http://localhost:3000";
