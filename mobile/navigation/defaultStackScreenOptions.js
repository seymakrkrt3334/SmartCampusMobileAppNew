import CAMPUS_COLORS from "../constants/campusColors";
import { smartHeaderLeft } from "./stackHeaderOptions";

/** Root ve sekme kök ekranları — geri ok gösterilmez */
export const NO_BACK_ROUTE_NAMES = new Set([
  "LoginHub",
  "StudentLogin",
  "StaffLogin",
  "StudentMain",
  "AdminDashboard",
  "FacultyHome",
  "CampusHome",
  "CampusSchedule",
  "CampusMap",
  "CampusFood",
  "CampusClassrooms",
]);

export const defaultStackScreenOptions = {
  headerStyle: {
    backgroundColor: CAMPUS_COLORS.card,
    shadowColor: "transparent",
    elevation: 0,
    borderBottomWidth: 1,
    borderBottomColor: CAMPUS_COLORS.border,
  },
  headerTintColor: CAMPUS_COLORS.text,
  headerTitleStyle: {
    fontWeight: "700",
    color: CAMPUS_COLORS.text,
    fontSize: 17,
  },
  headerBackTitleVisible: false,
  headerLeft: smartHeaderLeft(CAMPUS_COLORS.text),
  cardStyle: {
    backgroundColor: CAMPUS_COLORS.shellNavy,
  },
  gestureEnabled: true,
};
