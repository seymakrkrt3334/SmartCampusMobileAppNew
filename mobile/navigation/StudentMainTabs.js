import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createStackNavigator } from "@react-navigation/stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CampusHomeScreen from "../screens/CampusHomeScreen";
import CampusAnnouncementsScreen from "../screens/CampusAnnouncementsScreen";
import CampusAnnouncementDetailScreen from "../screens/CampusAnnouncementDetailScreen";
import CampusAddAnnouncementScreen from "../screens/CampusAddAnnouncementScreen";
import CampusEventsScreen from "../screens/CampusEventsScreen";
import CampusEventDetailScreen from "../screens/CampusEventDetailScreen";
import CampusAddEventScreen from "../screens/CampusAddEventScreen";
import ScheduleRootScreen from "../screens/ScheduleRootScreen";
import CampusClassroomsScreen from "../screens/CampusClassroomsScreen";
import FeedbackScreen from "../screens/FeedbackScreen";
import CampusMapScreen from "../screens/CampusMapScreen";
import CampusFoodPlaceholderScreen from "../screens/CampusFoodPlaceholderScreen";
import CAMPUS_COLORS from "../constants/campusColors";
import { defaultStackScreenOptions } from "./defaultStackScreenOptions";
import { studentStackHeaderLeft } from "./stackHeaderOptions";

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

const headerOptions = {
  ...defaultStackScreenOptions,
  headerLeft: studentStackHeaderLeft(CAMPUS_COLORS.text),
};

const campusHubHeader = {
  title: "Campus Hub",
  headerBackTitleVisible: false,
  headerLeft: () => null,
};

function HomeStackScreen() {
  return (
    <Stack.Navigator screenOptions={headerOptions}>
      <Stack.Screen name="CampusHome" component={CampusHomeScreen} options={campusHubHeader} />
      <Stack.Screen
        name="CampusAnnouncementDetail"
        component={CampusAnnouncementDetailScreen}
        options={{ title: "Duyuru", headerBackTitleVisible: false }}
      />
      <Stack.Screen
        name="CampusEventDetail"
        component={CampusEventDetailScreen}
        options={{ title: "Etkinlik", headerBackTitleVisible: false }}
      />
    </Stack.Navigator>
  );
}

function ScheduleStackScreen() {
  return (
    <Stack.Navigator screenOptions={headerOptions}>
      <Stack.Screen
        name="CampusSchedule"
        component={ScheduleRootScreen}
        options={({ route }) => ({
          title: route.params?.adminTitle || "Program",
          headerBackTitleVisible: false,
        })}
      />
    </Stack.Navigator>
  );
}

function MapStackScreen() {
  return (
    <Stack.Navigator screenOptions={headerOptions}>
      <Stack.Screen
        name="CampusMap"
        component={CampusMapScreen}
        options={{ title: "Harita", headerBackTitleVisible: false }}
      />
    </Stack.Navigator>
  );
}

function FoodStackScreen() {
  return (
    <Stack.Navigator screenOptions={headerOptions}>
      <Stack.Screen
        name="CampusFood"
        component={CampusFoodPlaceholderScreen}
        options={{ title: "Yemek", headerBackTitleVisible: false }}
      />
    </Stack.Navigator>
  );
}

function MenuStackScreen() {
  return (
    <Stack.Navigator screenOptions={headerOptions} initialRouteName="CampusClassrooms">
      <Stack.Screen
        name="CampusClassrooms"
        component={CampusClassroomsScreen}
        options={{ title: "Sınıflar", headerBackTitleVisible: false }}
      />
      <Stack.Screen
        name="CampusAnnouncements"
        component={CampusAnnouncementsScreen}
        options={{ title: "Duyurular", headerBackTitleVisible: false }}
      />
      <Stack.Screen
        name="MenuAnnouncementDetail"
        component={CampusAnnouncementDetailScreen}
        options={{ title: "Duyuru", headerBackTitleVisible: false }}
      />
      <Stack.Screen
        name="CampusAddAnnouncement"
        component={CampusAddAnnouncementScreen}
        options={{ title: "Duyuru ekle", headerBackTitleVisible: false }}
      />
      <Stack.Screen
        name="CampusEvents"
        component={CampusEventsScreen}
        options={{ title: "Etkinlikler", headerBackTitleVisible: false }}
      />
      <Stack.Screen
        name="MenuEventDetail"
        component={CampusEventDetailScreen}
        options={{ title: "Etkinlik", headerBackTitleVisible: false }}
      />
      <Stack.Screen
        name="CampusAddEvent"
        component={CampusAddEventScreen}
        options={{ title: "Etkinlik ekle", headerBackTitleVisible: false }}
      />
      <Stack.Screen
        name="MenuFeedback"
        component={FeedbackScreen}
        options={{ title: "Geri bildirim", headerBackTitleVisible: false }}
      />
    </Stack.Navigator>
  );
}

export default function StudentMainTabs() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 10);
  const tabBarHeight = 52 + bottomInset;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: CAMPUS_COLORS.primary,
        tabBarInactiveTintColor: CAMPUS_COLORS.subtext,
        tabBarStyle: {
          borderTopColor: CAMPUS_COLORS.border,
          backgroundColor: CAMPUS_COLORS.card,
          height: tabBarHeight,
          paddingBottom: bottomInset,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "700" },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeStackScreen}
        options={{
          title: "Kampüs",
          tabBarLabel: "Ana",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="home-variant-outline" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="ScheduleTab"
        component={ScheduleStackScreen}
        options={{
          tabBarLabel: "Program",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="calendar-clock" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="MapTab"
        component={MapStackScreen}
        options={{
          tabBarLabel: "Harita",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="map-outline" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="FoodTab"
        component={FoodStackScreen}
        options={{
          tabBarLabel: "Yemek",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="silverware-fork-knife" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="MenuTab"
        component={MenuStackScreen}
        options={{
          tabBarLabel: "Sınıflar",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="door" color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}
