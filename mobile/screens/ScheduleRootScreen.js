import React from "react";
import { ActivityIndicator, View, StyleSheet } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import CampusDecorBackground from "../components/CampusDecorBackground";
import CAMPUS_COLORS from "../constants/campusColors";
import { getAuthMe } from "../services/campusApi";
import CampusScheduleScreen from "./CampusScheduleScreen";
import AdminProgramScreen from "./AdminProgramScreen";

/** Program sekmesi: öğrenci/akademisyen → ders programı; yönetici → not + etkinlik ajandası. */
export default function ScheduleRootScreen(props) {
  const [role, setRole] = React.useState(null);
  const [ready, setReady] = React.useState(false);

  useFocusEffect(
    React.useCallback(() => {
      getAuthMe()
        .then((u) => setRole(u?.role || null))
        .catch(() => setRole(null))
        .finally(() => setReady(true));
    }, [])
  );

  if (!ready) {
    return (
      <View style={styles.root}>
        <CampusDecorBackground />
        <View style={styles.center}>
          <ActivityIndicator color={CAMPUS_COLORS.primary} />
        </View>
      </View>
    );
  }

  if (role === "ADMIN") {
    return <AdminProgramScreen {...props} />;
  }

  return <CampusScheduleScreen {...props} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
});
