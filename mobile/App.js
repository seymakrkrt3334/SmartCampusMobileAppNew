import "react-native-gesture-handler";
import React, { useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { NavigationContainer } from "@react-navigation/native";
import AppNavigator from "./navigation/AppNavigator";
import * as SecureStore from "expo-secure-store";
import { ActivityIndicator, View, StyleSheet } from "react-native";
import axios from "axios";
import { API_BASE_URL } from "./config/apiBaseUrl";
import { getHomeRouteForRole } from "./navigation/roleHome";
import { navigationRef } from "./navigation/rootNavigation";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { registerForPushNotificationsAsync } from "./utils/pushNotifications";
import { useNotificationRouting } from "./hooks/useNotificationRouting";

export default function App() {
  const [loading, setLoading] = useState(true);
  const [initialRouteName, setInitialRouteName] = useState("LoginHub");

  useEffect(() => {
    const bootstrap = async () => {
      const token = await SecureStore.getItemAsync("accessToken");
      const userRole = await SecureStore.getItemAsync("userRole");
      if (token) {
        try {
          const { data } = await axios.get(`${API_BASE_URL}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 12000,
          });
          const role = data?.user?.role || userRole;
          await SecureStore.setItemAsync("userRole", role);
          setInitialRouteName(getHomeRouteForRole(role));
          registerForPushNotificationsAsync().catch(() => {});
        } catch {
          await SecureStore.deleteItemAsync("accessToken");
          await SecureStore.deleteItemAsync("userRole");
        }
      }
      setLoading(false);
    };
    bootstrap();
  }, []);

  useNotificationRouting();

  if (loading) {
    return (
      <View style={styles.loaderWrap}>
        <ActivityIndicator size="large" color="#2f4ecf" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer ref={navigationRef}>
        <StatusBar style="dark" />
        <AppNavigator initialRouteName={initialRouteName} />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loaderWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f7f7f8",
  },
});
