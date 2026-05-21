import { CommonActions } from "@react-navigation/native";
import { navigateFromRoot } from "./rootNavigation";

export function findStudentTabNavigator(navigation) {
  let nav = navigation;
  while (nav) {
    const st = nav.getState?.();
    const names = st?.routes?.map((r) => r.name) || [];
    if (names.includes("HomeTab") && names.includes("MenuTab")) {
      return nav;
    }
    nav = nav.getParent?.();
  }
  return null;
}

function navigateStudentMainNested(navigation, tabName, screenName, params) {
  navigation.navigate("StudentMain", {
    screen: tabName,
    params: params !== undefined ? { screen: screenName, params } : { screen: screenName },
  });
}

export function goCampusAnnouncements(navigation) {
  if (findStudentTabNavigator(navigation)) {
    navigation.navigate("MenuTab", { screen: "CampusAnnouncements" });
    return;
  }
  navigateStudentMainNested(navigation, "MenuTab", "CampusAnnouncements");
}

export function goCampusEvents(navigation) {
  if (findStudentTabNavigator(navigation)) {
    navigation.navigate("MenuTab", { screen: "CampusEvents" });
    return;
  }
  navigateStudentMainNested(navigation, "MenuTab", "CampusEvents");
}

export function goCampusSchedule(navigation) {
  if (findStudentTabNavigator(navigation)) {
    navigation.navigate("ScheduleTab", { screen: "CampusSchedule" });
    return;
  }
  navigation.navigate("CampusSchedule");
}

/** Sınıflar sekmesi: derslik listesi (CampusClassrooms). Etkinlik/duyuru stack’ini sıfırlar. */
export function resetMenuTabToClassrooms(navigation) {
  const tabNav = findStudentTabNavigator(navigation) || navigation;
  const state = tabNav.getState?.();
  if (!state?.routes?.length) {
    tabNav.navigate?.("MenuTab", { screen: "CampusClassrooms" });
    return;
  }
  const menuIndex = state.routes.findIndex((r) => r.name === "MenuTab");
  if (menuIndex < 0) {
    tabNav.navigate("MenuTab", { screen: "CampusClassrooms" });
    return;
  }
  tabNav.dispatch(
    CommonActions.reset({
      index: menuIndex,
      routes: state.routes.map((route) =>
        route.name === "MenuTab"
          ? {
              name: "MenuTab",
              state: {
                index: 0,
                routes: [{ name: "CampusClassrooms" }],
              },
            }
          : { ...route }
      ),
    })
  );
}

export function goCampusClassrooms(navigation) {
  const tabNav = findStudentTabNavigator(navigation);
  if (tabNav) {
    tabNav.navigate("MenuTab", { screen: "CampusClassrooms" });
    return;
  }
  let nav = navigation;
  while (nav?.getParent) {
    const names = nav.getState?.()?.routeNames || [];
    if (names.includes("CampusClassrooms")) {
      nav.navigate("CampusClassrooms");
      return;
    }
    if (names.includes("FacultyHome") || names.includes("StudentMain")) {
      nav.navigate("CampusClassrooms");
      return;
    }
    nav = nav.getParent();
  }
  if (navigation?.navigate) {
    navigation.navigate("CampusClassrooms");
    return;
  }
  navigateFromRoot("CampusClassrooms");
}

export function goFeedback(navigation) {
  if (findStudentTabNavigator(navigation)) {
    navigation.navigate("MenuTab", { screen: "MenuFeedback" });
    return;
  }
  navigation.navigate("Feedback");
}

export function goCampusAnnouncementDetail(navigation, item) {
  if (findStudentTabNavigator(navigation)) {
    navigation.navigate("HomeTab", { screen: "CampusAnnouncementDetail", params: { item } });
    return;
  }
  navigateStudentMainNested(navigation, "HomeTab", "CampusAnnouncementDetail", { item });
}

export function goCampusEventDetail(navigation, item) {
  if (findStudentTabNavigator(navigation)) {
    navigation.navigate("HomeTab", { screen: "CampusEventDetail", params: { item } });
    return;
  }
  navigateStudentMainNested(navigation, "HomeTab", "CampusEventDetail", { item });
}

export function goNotifications() {
  navigateFromRoot("Notifications");
}

/** @param {{ noteId?: number, fromNotification?: boolean }} [options] */
export function goAdminDailyNotes(options = {}) {
  const params = {};
  if (options.noteId != null && !Number.isNaN(Number(options.noteId))) {
    params.noteId = Number(options.noteId);
  }
  if (options.fromNotification) params.fromNotification = true;
  navigateFromRoot("AdminDailyNotes", Object.keys(params).length ? params : undefined);
}

export function goCampusAddAnnouncement(navigation) {
  if (findStudentTabNavigator(navigation)) {
    navigation.navigate("MenuTab", { screen: "CampusAddAnnouncement" });
    return;
  }
  navigateStudentMainNested(navigation, "MenuTab", "CampusAddAnnouncement");
}

export function goFacultyPlan(navigation) {
  navigation.navigate("FacultyPlan");
}

/** Alt sekmeden veya iç sayfadan Kampüs ana sayfasına (Campus Hub) döner. */
export function goCampusHub(navigation) {
  const tabNav = findStudentTabNavigator(navigation);
  if (tabNav) {
    tabNav.navigate("HomeTab", { screen: "CampusHome" });
    return;
  }
  navigateStudentMainNested(navigation, "HomeTab", "CampusHome");
}
