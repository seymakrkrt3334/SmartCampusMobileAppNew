import type { NavigationContainerRef } from "@react-navigation/native";
import type { ParsedNotificationPayload } from "../types/pushNotifications";
import { parsePushNotificationData } from "./parsePushNotificationData";
import { navigateFromRoot } from "../navigation/rootNavigation";
import {
  goAdminDailyNotes,
  goCampusAnnouncements,
  goCampusClassrooms,
  goCampusEvents,
  goCampusSchedule,
  goFeedback,
  goFacultyPlan,
} from "../navigation/navigationHelpers";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyNav = NavigationContainerRef<any> | null | undefined;

function getRootNavigation(nav?: AnyNav): AnyNav {
  if (nav?.isReady?.()) return nav;
  const { navigationRef } = require("../navigation/rootNavigation");
  return navigationRef?.isReady?.() ? navigationRef : null;
}

/**
 * `data.screen` + `data.params` ile hedef sayfaya gider.
 * Expo Router yolları React Navigation ekranlarına eşlenir.
 */
export function navigateFromNotificationData(
  navigation: AnyNav | undefined,
  rawData: Record<string, unknown> | null | undefined
): boolean {
  const parsed: ParsedNotificationPayload | null = parsePushNotificationData(rawData);
  if (!parsed) return false;

  const nav = getRootNavigation(navigation);
  if (!nav) return false;

  const p = parsed.params || {};

  switch (parsed.screen) {
    case "/(student)/grades":
    case "/(student)/schedule":
      goCampusSchedule(nav);
      return true;

    case "/(student)/classrooms":
      goCampusClassrooms(nav);
      return true;

    case "/(academic)/appointments":
      goFacultyPlan(nav);
      return true;

    case "/(academic)/schedule":
      goCampusSchedule(nav);
      return true;

    case "/(academic)/schedule-editor":
      nav.navigate("FacultyScheduleEditor", {
        courseId: p.courseId,
        day: p.day,
      });
      return true;

    case "/(admin)/daily-notes": {
      const noteId =
        p.noteId != null
          ? Number(p.noteId)
          : parsed.linkId != null
            ? Number(parsed.linkId)
            : undefined;
      goAdminDailyNotes({
        noteId: Number.isFinite(noteId) ? noteId : undefined,
        fromNotification: true,
      });
      return true;
    }

    case "/(admin)/dashboard":
      navigateFromRoot("AdminDashboard");
      return true;

    case "/(shared)/emergency":
      navigateFromRoot("Notifications", {
        emergency: true,
        emergencyId: p.emergencyId ?? p.announcementId,
        title: p.title,
      });
      return true;

    case "/(shared)/notifications":
      navigateFromRoot("Notifications", {
        notificationId: parsed.notificationId ?? p.notificationId,
      });
      return true;

    case "/(shared)/announcements":
      goCampusAnnouncements(nav);
      return true;

    case "/(shared)/messages":
      goFeedback(nav);
      return true;

    case "/(shared)/events":
      goCampusEvents(nav);
      return true;

    default:
      navigateFromRoot("Notifications", {
        notificationId: parsed.notificationId,
      });
      return true;
  }
}
