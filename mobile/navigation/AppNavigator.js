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
import StudentMainTabs from "./StudentMainTabs";
import CAMPUS_COLORS from "../constants/campusColors";

const Stack = createStackNavigator();

export default function AppNavigator({ initialRouteName = "LoginHub" }) {
  return (
    <Stack.Navigator
      initialRouteName={initialRouteName}
      screenOptions={{
        headerStyle: {
          backgroundColor: CAMPUS_COLORS.card,
          shadowColor: "transparent",
          elevation: 0,
        },
        headerTintColor: CAMPUS_COLORS.text,
        headerTitleStyle: {
          fontWeight: "600",
          color: CAMPUS_COLORS.text,
        },
        cardStyle: {
          backgroundColor: CAMPUS_COLORS.shellNavy,
        },
      }}
    >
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
        options={{ title: "Create Account", headerBackTitleVisible: false }}
      />
      <Stack.Screen
        name="Feedback"
        component={FeedbackScreen}
        options={{ title: "Feedback" }}
      />
      <Stack.Screen
        name="AdminDashboard"
        component={AdminDashboardScreen}
        options={{
          title: "Admin panel",
          headerBackTitleVisible: false,
          headerLeft: () => null,
        }}
      />
      <Stack.Screen
        name="FacultyHome"
        component={FacultyHomeScreen}
        options={{
          title: "Faculty home",
          headerBackTitleVisible: false,
          headerLeft: () => null,
        }}
      />
      <Stack.Screen
        name="FacultyScheduleEditor"
        component={FacultyScheduleEditorScreen}
        options={{ title: "Ders programı yönetimi", headerBackTitleVisible: true }}
      />
      <Stack.Screen
        name="StudentMain"
        component={StudentMainTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="CampusSchedule"
        component={CampusScheduleScreen}
        options={{ title: "Campus Schedule", headerBackTitleVisible: false }}
      />
      <Stack.Screen
        name="CampusClassrooms"
        component={CampusClassroomsScreen}
        options={{ title: "Campus Classrooms", headerBackTitleVisible: false }}
      />
    </Stack.Navigator>
  );
}
