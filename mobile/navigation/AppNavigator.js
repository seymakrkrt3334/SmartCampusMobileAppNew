import React from "react";
import { createStackNavigator } from "@react-navigation/stack";
import LoginHubScreen from "../screens/LoginHubScreen";
import CredentialLoginScreen from "../screens/CredentialLoginScreen";
import RegisterScreen from "../screens/RegisterScreen";
import FeedbackScreen from "../screens/FeedbackScreen";
import CampusScheduleScreen from "../screens/CampusScheduleScreen";
import CampusClassroomsScreen from "../screens/CampusClassroomsScreen";
import AdminDashboardScreen from "../screens/AdminDashboardScreen";
import FacultyHomeScreen from "../screens/FacultyHomeScreen";
import FacultyScheduleEditorScreen from "../screens/FacultyScheduleEditorScreen";
import FacultyPlanScreen from "../screens/FacultyPlanScreen";
import NotificationsScreen from "../screens/NotificationsScreen";
import AdminDailyNotesScreen from "../screens/AdminDailyNotesScreen";
import StudentMainTabs from "./StudentMainTabs";
import { defaultStackScreenOptions } from "./defaultStackScreenOptions";
import { smartHeaderLeft } from "./stackHeaderOptions";
import CAMPUS_COLORS from "../constants/campusColors";

const Stack = createStackNavigator();

export default function AppNavigator({ initialRouteName = "LoginHub" }) {
  return (
    <Stack.Navigator initialRouteName={initialRouteName} screenOptions={defaultStackScreenOptions}>
      <Stack.Screen
        name="LoginHub"
        component={LoginHubScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="StudentLogin"
        component={CredentialLoginScreen}
        initialParams={{ mode: "student" }}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="StaffLogin"
        component={CredentialLoginScreen}
        initialParams={{ mode: "staff" }}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Register"
        component={RegisterScreen}
        options={{ title: "Kayıt ol" }}
      />
      <Stack.Screen
        name="Feedback"
        component={FeedbackScreen}
        options={{ title: "Mesajlar" }}
      />
      <Stack.Screen
        name="AdminDashboard"
        component={AdminDashboardScreen}
        options={{
          title: "Yönetim",
          headerBackTitleVisible: false,
          headerLeft: () => null,
          headerStyle: { backgroundColor: "#FEF3C7" },
        }}
      />
      <Stack.Screen
        name="FacultyHome"
        component={FacultyHomeScreen}
        options={{
          title: "Akademisyen",
          headerBackTitleVisible: false,
          headerLeft: () => null,
          headerStyle: { backgroundColor: "#CCFBF1" },
        }}
      />
      <Stack.Screen
        name="FacultyScheduleEditor"
        component={FacultyScheduleEditorScreen}
        options={{ title: "Ders programı yönetimi" }}
      />
      <Stack.Screen
        name="FacultyPlan"
        component={FacultyPlanScreen}
        options={{ title: "Telafi & Etkinlik Planla" }}
      />
      <Stack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: "Bildirimler" }}
      />
      <Stack.Screen
        name="AdminDailyNotes"
        component={AdminDailyNotesScreen}
        options={{ title: "Günlük notlarım" }}
      />
      <Stack.Screen
        name="StudentMain"
        component={StudentMainTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="CampusSchedule"
        component={CampusScheduleScreen}
        options={{ title: "Ders programı" }}
      />
      <Stack.Screen
        name="CampusClassrooms"
        component={CampusClassroomsScreen}
        options={({ navigation }) => ({
          title: "Sınıflar",
          headerBackTitleVisible: false,
          headerLeft: navigation.canGoBack() ? smartHeaderLeft(CAMPUS_COLORS.text) : () => null,
        })}
      />
    </Stack.Navigator>
  );
}
