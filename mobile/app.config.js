const apiUrl =
  process.env.EXPO_PUBLIC_API_URL?.trim()?.replace(/\/$/, "") ||
  "http://10.28.3.9:3001";

module.exports = {
  expo: {
    name: "mobile",
    slug: "mobile",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff",
    },
    ios: { supportsTablet: true },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#ffffff",
      },
      edgeToEdgeEnabled: true,
    },
    web: { favicon: "./assets/favicon.png" },
    updates: { checkAutomatically: "NEVER", enabled: false },
    plugins: [
      "expo-font",
      "expo-secure-store",
      [
        "expo-image-picker",
        {
          photosPermission: "Profil fotoğrafı için galeriye erişim gerekir.",
          cameraPermission: "Profil fotoğrafı için kameraya erişim gerekir.",
        },
      ],
      [
        "expo-notifications",
        {
          icon: "./assets/icon.png",
          color: "#2f4ecf",
          defaultChannel: "default",
        },
      ],
      [
        "expo-build-properties",
        {
          android: {
            usesCleartextTraffic: true,
          },
        },
      ],
    ],
    extra: {
      apiUrl,
    },
  },
};
