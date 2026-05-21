import Constants from "expo-constants";

/**
 * Öncelik: app.config.js extra → EXPO_PUBLIC_API_URL → varsayılan port 3001
 * Fiziksel telefon: mobile/.env içinde bilgisayar Wi-Fi IP (ipconfig)
 * Android emülatör (aynı PC): http://10.0.2.2:3001
 */
/** .env (Metro) öncelikli; app.config extra yedek (eski IP önbelleğini önler) */
const fromEnv = process.env.EXPO_PUBLIC_API_URL;
const fromExtra = Constants.expoConfig?.extra?.apiUrl;
const raw = fromEnv || fromExtra;

const normalized =
  typeof raw === "string" && raw.trim() ? raw.trim().replace(/\/$/, "") : "";

export const API_BASE_URL = normalized || "http://10.28.3.9:3001";
