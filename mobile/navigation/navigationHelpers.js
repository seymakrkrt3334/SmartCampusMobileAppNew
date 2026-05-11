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

export function goCampusClassrooms(navigation) {
  if (findStudentTabNavigator(navigation)) {
    navigation.navigate("MenuTab", { screen: "CampusClassrooms" });
    return;
  }
  navigateStudentMainNested(navigation, "MenuTab", "CampusClassrooms");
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

export function goCampusAddAnnouncement(navigation) {
  if (findStudentTabNavigator(navigation)) {
    navigation.navigate("MenuTab", { screen: "CampusAddAnnouncement" });
    return;
  }
  navigateStudentMainNested(navigation, "MenuTab", "CampusAddAnnouncement");
}
