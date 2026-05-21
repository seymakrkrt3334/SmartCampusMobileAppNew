import { LogBox, Platform } from "react-native";
import Constants from "expo-constants";

/**
 * Expo Go (SDK 53+): uzak push (getExpoPushTokenAsync) desteklenmez.
 * Uygulama içi bildirimler (API listesi) çalışır; telefon push için development build gerekir.
 */
export function isExpoGoClient() {
  if (Constants.appOwnership === "expo") return true;
  if (Constants.executionEnvironment === "storeClient") return true;
  return false;
}

export function isRemotePushSupported() {
  if (isExpoGoClient()) return false;
  if (Platform.OS === "ios") {
    const model = String(Platform.constants?.model || "");
    if (model === "Simulator" || model.toLowerCase().includes("simulator")) {
      return false;
    }
  }
  return true;
}

// Expo Go yenilemede alttaki kırmızı şeridi gizle (beklenen SDK sınırı, uygulama hatası değil)
LogBox.ignoreLogs([
  "expo-notifications",
  "Android Push notifications",
  "removed from Expo Go",
  "Use a development build",
]);

let notificationsModule = null;
let handlerConfigured = false;

async function getNotifications() {
  if (!notificationsModule) {
    notificationsModule = await import("expo-notifications");
  }
  return notificationsModule;
}

async function ensureNotificationHandler() {
  if (handlerConfigured || isExpoGoClient()) return;
  try {
    const Notifications = await getNotifications();
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
    handlerConfigured = true;
  } catch {
    /* ignore */
  }
}

/**
 * Giriş sonrası Expo push token (yalnızca development build / standalone).
 * Expo Go'da hiç çağrılmaz — kırmızı hata çıkmaz.
 */
export async function registerForPushNotificationsAsync() {
  if (!isRemotePushSupported()) {
    return null;
  }

  try {
    const Notifications = await getNotifications();
    await ensureNotificationHandler();

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Smart Campus",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#2f4ecf",
      });
    }

    const { status: existing } = await Notifications.getPermissionsAsync();
    let finalStatus = existing;
    if (existing !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== "granted") {
      return null;
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

    const result = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    const expoPushToken = result?.data;
    if (!expoPushToken) return null;

    const { registerPushToken } = await import("../services/campusApi");
    await registerPushToken({
      token: expoPushToken,
      platform: Platform.OS,
    });

    return expoPushToken;
  } catch {
    return null;
  }
}

export async function addNotificationResponseListener(handler) {
  if (isExpoGoClient()) {
    return { remove: () => {} };
  }
  try {
    const Notifications = await getNotifications();
    await ensureNotificationHandler();
    return Notifications.addNotificationResponseReceivedListener(handler);
  } catch {
    return { remove: () => {} };
  }
}

export async function addNotificationReceivedListener(handler) {
  if (isExpoGoClient()) {
    return { remove: () => {} };
  }
  try {
    const Notifications = await getNotifications();
    return Notifications.addNotificationReceivedListener(handler);
  } catch {
    return { remove: () => {} };
  }
}
