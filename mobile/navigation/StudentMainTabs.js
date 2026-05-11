import React from "react";
import { View } from "react-native";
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
import CampusScheduleScreen from "../screens/CampusScheduleScreen";
import CampusClassroomsScreen from "../screens/CampusClassroomsScreen";
import FeedbackScreen from "../screens/FeedbackScreen";
import CampusMapScreen from "../screens/CampusMapScreen";
import CampusFoodPlaceholderScreen from "../screens/CampusFoodPlaceholderScreen";
import StudentMoreScreen from "../screens/StudentMoreScreen";
import AiChatFab from "../components/AiChatFab";
import CAMPUS_COLORS from "../constants/campusColors";

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

const stackCardStyle = { backgroundColor: CAMPUS_COLORS.shellNavy };
const headerOptions = {
  headerStyle: {
    backgroundColor: CAMPUS_COLORS.card,
    shadowColor: "transparent",
    elevation: 0,
    borderBottomWidth: 1,
    borderBottomColor: CAMPUS_COLORS.border,
  },
  headerTintColor: CAMPUS_COLORS.text,
  headerTitleStyle: { fontWeight: "700", color: CAMPUS_COLORS.text, fontSize: 17 },
  cardStyle: stackCardStyle,
};

function HomeStackScreen() {
  return (
    <Stack.Navigator screenOptions={headerOptions}>
      <Stack.Screen
        name="CampusHome"
        component={CampusHomeScreen}
        options={{ title: "Kampüs", headerBackTitleVisible: false }}
      />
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
        component={CampusScheduleScreen}
        options={{ title: "Ders programı", headerBackTitleVisible: false }}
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
        name="StudentMore"
        component={StudentMoreScreen}
        options={{ title: "Servisler", headerBackTitleVisible: false }}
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
    <View style={{ flex: 1 }}>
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
        listeners={({ navigation }) => ({
          tabPress: () => {
            // "Sınıflar" sekmesine her basışta derslik ana ekranına dön.
            navigation.navigate("MenuTab", { screen: "CampusClassrooms" });
          },
        })}
        options={{
          tabBarLabel: "Sınıflar",
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="door" color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
    <AiChatFab bottomExtra={62} />
    </View>
  );
}
