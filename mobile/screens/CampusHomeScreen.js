import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import * as SecureStore from "expo-secure-store";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CampusCard from "../components/CampusCard";
import { LinearGradient } from "expo-linear-gradient";
import CampusDecorBackground from "../components/CampusDecorBackground";
import RoleHomeBanner, {
  ROLE_HOME_THEMES,
  applyRoleHeaderOptions,
} from "../components/RoleHomeBanner";
import StudentProfileCard from "../components/StudentProfileCard";
import CAMPUS_COLORS from "../constants/campusColors";
import {
  getAuthMe,
  getCampusAnnouncements,
  getCampusEvents,
  getCampusGuides,
  getAdminDailyNotes,
  getCampusSchedule,
  getUnreadNotificationCount,
} from "../services/campusApi";
import {
  goCampusAddAnnouncement,
  goCampusAnnouncementDetail,
  goCampusAnnouncements,
  goCampusClassrooms,
  goCampusEventDetail,
  goCampusEvents,
  goAdminDailyNotes,
  goCampusSchedule,
  goFeedback,
  goNotifications,
} from "../navigation/navigationHelpers";
import { navigateFromRoot, resetToLoginRoute } from "../navigation/rootNavigation";
import CAMPUS_IMAGES from "../constants/campusImages";
import { pickUpNextFromSchedule } from "../utils/scheduleDayUtils";

function formatRelativeEvent(dateStr) {
  const t = new Date(dateStr).getTime();
  if (!Number.isFinite(t)) return "";
  const diff = t - Date.now();
  const h = Math.round(diff / (60 * 60 * 1000));
  if (h < 1 && diff > 0) return "yakında";
  if (h >= 1 && h < 24) return `${h} saat içinde`;
  const d = Math.round(diff / (24 * 60 * 60 * 1000));
  if (d === 1) return "yarın";
  if (d > 1 && d < 7) return `${d} gün içinde`;
  return new Date(dateStr).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

export default function CampusHomeScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const scrollBottomPad = Math.max(insets.bottom, 12) + 20;
  const [loading, setLoading] = useState(false);
  const [viewerRole, setViewerRole] = useState(null);
  const [viewerUser, setViewerUser] = useState(null);
  const [latestAnnouncements, setLatestAnnouncements] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [scheduleList, setScheduleList] = useState([]);
  const [scheduleNeedsAssignment, setScheduleNeedsAssignment] = useState(false);
  const [campusGuides, setCampusGuides] = useState([]);
  const [tick, setTick] = useState(0);
  const [notifUnread, setNotifUnread] = useState(0);
  const [adminNextNote, setAdminNextNote] = useState(null);
  const isAdmin = viewerRole === "ADMIN";
  const isFaculty = viewerRole === "FACULTY";
  const isStudentRole = viewerRole === "STUDENT";

  useEffect(() => {
    const id = setInterval(() => setTick((x) => x + 1), 30 * 1000);
    return () => clearInterval(id);
  }, []);

  const upNext = useMemo(() => pickUpNextFromSchedule(scheduleList), [scheduleList, tick]);

  const loadData = async () => {
    setLoading(true);
    try {
      const user = await getAuthMe().catch(() => null);
      const role = user?.role || null;
      setViewerRole(role);
      setViewerUser(user);

      const [announcements, events, schedulePayload, guides, unreadNotif, adminNotes] =
        await Promise.all([
          getCampusAnnouncements(),
          getCampusEvents(),
          role === "ADMIN" ? Promise.resolve({ schedule: [], needsProgramAssignment: false }) : getCampusSchedule(),
          getCampusGuides().catch(() => []),
          getUnreadNotificationCount().catch(() => 0),
          role === "ADMIN"
            ? getAdminDailyNotes().catch(() => ({ nextNote: null }))
            : Promise.resolve({ nextNote: null }),
        ]);

      setNotifUnread(unreadNotif);
      setAdminNextNote(adminNotes?.nextNote || null);

      const now = Date.now();
      const upcoming = events
        .filter((item) => {
          const d = new Date(item.date).getTime();
          return Number.isFinite(d) && d >= now - 24 * 60 * 60 * 1000;
        })
        .sort((a, b) => new Date(a.date) - new Date(b.date));

      setLatestAnnouncements(announcements.slice(0, 4));
      setUpcomingEvents((upcoming.length ? upcoming : events).slice(0, 4));
      setScheduleList(schedulePayload?.schedule || []);
      setScheduleNeedsAssignment(Boolean(schedulePayload?.needsProgramAssignment));
      setCampusGuides(Array.isArray(guides) ? guides : []);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData().catch(() => {});
    }, [])
  );

  const handleLogout = async () => {
    await SecureStore.deleteItemAsync("accessToken");
    await SecureStore.deleteItemAsync("userRole");
    resetToLoginRoute();
  };

  useEffect(() => {
    if (isStudentRole) {
      applyRoleHeaderOptions(navigation, ROLE_HOME_THEMES.STUDENT);
    } else if (isFaculty) {
      applyRoleHeaderOptions(navigation, ROLE_HOME_THEMES.FACULTY);
    } else if (isAdmin) {
      applyRoleHeaderOptions(navigation, ROLE_HOME_THEMES.ADMIN);
    }
    navigation.setOptions({
      headerRight: () => (
        <Pressable style={styles.headerLogout} onPress={handleLogout}>
          <Text style={styles.headerLogoutText}>Çıkış</Text>
        </Pressable>
      ),
    });
  }, [navigation, isStudentRole, isFaculty, isAdmin]);

  const renderInsightCard = () => {
    if (isAdmin) {
      if (adminNextNote) {
        const when = new Date(adminNextNote.scheduledAt).toLocaleString("tr-TR", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        });
        return (
          <View>
            <Text style={styles.upNextLabel}>Sıradaki görev</Text>
            <Text style={styles.upNextTitle}>{adminNextNote.title}</Text>
            <Text style={styles.upNextMeta}>{when}</Text>
          </View>
        );
      }
      return (
        <Text style={styles.upNextMuted}>
          Günlük notlarım ile yapılacak işlerinizi planlayın; zamanı gelince bildirim alırsınız.
        </Text>
      );
    }
    if (isFaculty) {
      return (
        <Text style={styles.upNextMuted}>
          Ders programınız ve derslik durumuna kısayollardan ulaşın.
        </Text>
      );
    }
    return null;
  };

  const renderUpNext = () => {
    if (isAdmin || isFaculty) {
      return renderInsightCard();
    }
    if (scheduleNeedsAssignment) {
      return (
        <Text style={styles.upNextMuted}>
          Sınıf atamanız yapılınca sıradaki ders burada görünür. Menüden Program sekmesine de bakabilirsiniz.
        </Text>
      );
    }
    if (upNext.kind === "empty") {
      return <Text style={styles.upNextMuted}>Bugün için programda ders yok.</Text>;
    }
    if (upNext.kind === "done") {
      return (
        <View style={styles.upNextDoneRow}>
          <View style={styles.statusDot} />
          <Text style={styles.upNextDoneText}>Bugünkü dersler bitti.</Text>
        </View>
      );
    }
    if (upNext.kind === "current") {
      const m = upNext.endsInMin;
      const tail = m >= 60 ? `${Math.floor(m / 60)} sa ${m % 60} dk` : `${m} dk`;
      return (
        <>
          <Text style={styles.upNextTitle} numberOfLines={2}>
            {upNext.item.course}
          </Text>
          <Text style={styles.upNextMeta}>
            {upNext.item.classroom} · {upNext.item.time}
          </Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round(upNext.progress * 100)}%` }]} />
          </View>
          <Text style={styles.upNextEnds}>Bitmesine ~{tail}</Text>
        </>
      );
    }
    if (upNext.kind === "next") {
      const m = upNext.startsInMin;
      const when = m >= 60 ? `${Math.floor(m / 60)} sa ${m % 60} dk` : `${m} dk`;
      return (
        <>
          <Text style={styles.upNextLabel}>Sıradaki</Text>
          <Text style={styles.upNextTitle} numberOfLines={2}>
            {upNext.item.course}
          </Text>
          <Text style={styles.upNextMeta}>
            {upNext.item.classroom} · {upNext.item.time} · {when} sonra
          </Text>
        </>
      );
    }
    return null;
  };

  const showStudentProfile = isStudentRole && viewerUser;
  const homeTheme = isAdmin
    ? ROLE_HOME_THEMES.ADMIN
    : isFaculty
      ? ROLE_HOME_THEMES.FACULTY
      : ROLE_HOME_THEMES.STUDENT;

  return (
    <View style={[styles.screenRoot, { backgroundColor: homeTheme.screenBg }]}>
      <CampusDecorBackground />
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: scrollBottomPad }]}
      >
      {isStudentRole ? (
        <RoleHomeBanner theme={ROLE_HOME_THEMES.STUDENT} userName={viewerUser?.name} />
      ) : isFaculty ? (
        <RoleHomeBanner theme={ROLE_HOME_THEMES.FACULTY} userName={viewerUser?.name} />
      ) : isAdmin ? (
        <RoleHomeBanner theme={ROLE_HOME_THEMES.ADMIN} userName={viewerUser?.name} />
      ) : null}

      {showStudentProfile ? (
        <StudentProfileCard user={viewerUser} onUserChange={setViewerUser} />
      ) : null}

      <ImageBackground source={{ uri: CAMPUS_IMAGES.studentHero }} style={styles.hero} imageStyle={styles.heroImg}>
        {isStudentRole ? (
          <LinearGradient
            colors={[
              "rgba(255,255,255,0.05)",
              "rgba(30,58,138,0.28)",
              "rgba(15,23,42,0.72)",
            ]}
            locations={[0, 0.5, 1]}
            style={styles.heroGradient}
          >
            <View style={styles.heroTextWrap}>
              <Text style={[styles.heroTitle, styles.heroTitleOnDark]}>Smart Campus</Text>
              <Text style={[styles.heroSubtitle, styles.heroSubtitleOnDark]}>
                Hasan Kalyoncu Üniversitesi
              </Text>
            </View>
          </LinearGradient>
        ) : (
          <View style={[styles.heroOverlay, { backgroundColor: homeTheme.heroOverlay }]}>
            <Text style={[styles.heroTitle, styles.heroTitleOnDark]}>
              {isAdmin ? homeTheme.headline : homeTheme.headline}
            </Text>
            <Text style={[styles.heroSubtitle, styles.heroSubtitleOnDark]}>{homeTheme.subline}</Text>
          </View>
        )}
      </ImageBackground>

      <View style={styles.upNextCard}>
        <View style={styles.upNextHead}>
          <View style={styles.upNextIconWrap}>
            <MaterialCommunityIcons
              name={isAdmin || isFaculty ? "shield-account-outline" : "clock-outline"}
              size={24}
              color={CAMPUS_COLORS.primary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.upNextHeadTitle}>
              {isAdmin ? "Panel özeti" : isFaculty ? "Kampüs hub" : "Sıradaki ders"}
            </Text>
            {!isAdmin && !isFaculty ? (
              <Text style={styles.upNextHeadSub}>Bugünkü programa göre</Text>
            ) : null}
          </View>
        </View>
        {loading ? (
          <ActivityIndicator color={CAMPUS_COLORS.primary} style={{ marginVertical: 12 }} />
        ) : (
          renderUpNext()
        )}
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => goCampusAnnouncements(navigation)}>
          <View style={styles.actionRow}>
            <MaterialCommunityIcons name="bullhorn-outline" size={22} color={CAMPUS_COLORS.primary} />
            <Text style={styles.actionText}>{isAdmin ? "Kampüs duyuruları" : "Duyurular"}</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => goCampusEvents(navigation)}>
          <View style={styles.actionRow}>
            <MaterialCommunityIcons name="calendar-star" size={22} color={CAMPUS_COLORS.primary} />
            <Text style={styles.actionText}>{isAdmin ? "Etkinlik takvimi" : "Etkinlikler"}</Text>
          </View>
        </TouchableOpacity>
        {isAdmin ? (
          <>
            <TouchableOpacity style={styles.actionBtn} onPress={() => navigateFromRoot("AdminDashboard")}>
              <View style={styles.actionRow}>
                <MaterialCommunityIcons name="view-dashboard-outline" size={22} color={CAMPUS_COLORS.primary} />
                <Text style={styles.actionText}>Yönetim paneli</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionBtn} onPress={() => goCampusAddAnnouncement(navigation)}>
              <View style={styles.actionRow}>
                <MaterialCommunityIcons name="playlist-plus" size={22} color={CAMPUS_COLORS.primary} />
                <Text style={styles.actionText}>Yeni duyuru ekle</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionBtn} onPress={() => goAdminDailyNotes()}>
              <View style={styles.actionRow}>
                <MaterialCommunityIcons name="notebook-edit-outline" size={22} color={CAMPUS_COLORS.primary} />
                <Text style={styles.actionText}>Günlük notlarım</Text>
              </View>
            </TouchableOpacity>
          </>
        ) : isFaculty ? (
          <>
            <TouchableOpacity style={styles.actionBtn} onPress={() => goCampusSchedule(navigation)}>
              <View style={styles.actionRow}>
                <MaterialCommunityIcons name="calendar-clock" size={22} color={CAMPUS_COLORS.primary} />
                <Text style={styles.actionText}>Ders programım</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionBtn} onPress={() => goCampusClassrooms(navigation)}>
              <View style={styles.actionRow}>
                <MaterialCommunityIcons name="door" size={22} color={CAMPUS_COLORS.primary} />
                <Text style={styles.actionText}>Derslik durumu</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionBtn} onPress={() => navigateFromRoot("FacultyPlan")}>
              <View style={styles.actionRow}>
                <MaterialCommunityIcons name="calendar-plus" size={22} color={CAMPUS_COLORS.primary} />
                <Text style={styles.actionText}>Telafi / etkinlik planla</Text>
              </View>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity style={styles.actionBtn} onPress={() => goCampusSchedule(navigation)}>
              <View style={styles.actionRow}>
                <MaterialCommunityIcons name="calendar-clock" size={22} color={CAMPUS_COLORS.primary} />
                <Text style={styles.actionText}>Haftalık program</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionBtn} onPress={() => goCampusClassrooms(navigation)}>
              <View style={styles.actionRow}>
                <MaterialCommunityIcons name="door" size={22} color={CAMPUS_COLORS.primary} />
                <Text style={styles.actionText}>Sınıflar</Text>
              </View>
            </TouchableOpacity>
          </>
        )}
        <TouchableOpacity style={styles.actionBtn} onPress={() => goNotifications(navigation)}>
          <View style={styles.actionRow}>
            <MaterialCommunityIcons name="bell-outline" size={22} color={CAMPUS_COLORS.primary} />
            <Text style={styles.actionText}>Bildirimler</Text>
            {notifUnread > 0 ? (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>{notifUnread > 99 ? "99+" : notifUnread}</Text>
              </View>
            ) : null}
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, styles.feedbackBtn]} onPress={() => goFeedback(navigation)}>
          <View style={styles.actionRow}>
            <MaterialCommunityIcons name="message-text-outline" size={22} color="#fff" />
            <Text style={styles.feedbackBtnText}>Geri bildirim</Text>
          </View>
        </TouchableOpacity>
      </View>

      {loading ? null : (
        <>
          {campusGuides.length > 0 ? (
            <CampusCard>
              <View style={styles.cardHead}>
                <MaterialCommunityIcons name="information-outline" size={22} color={CAMPUS_COLORS.primary} />
                <Text style={styles.section}>Kampüs rehberi</Text>
              </View>
              {campusGuides.map((g, idx) => (
                <View key={g.id} style={[styles.guideBlock, idx === 0 && styles.guideBlockFirst]}>
                  <Text style={styles.guideTitle}>{g.title}</Text>
                  <Text style={styles.guideBody}>{g.content}</Text>
                </View>
              ))}
            </CampusCard>
          ) : null}

          <CampusCard>
            <View style={styles.cardHead}>
              <MaterialCommunityIcons name="account-group-outline" size={22} color={CAMPUS_COLORS.primary} />
              <Text style={styles.section}>Etkinlikler</Text>
            </View>
            {upcomingEvents.length === 0 ? (
              <Text style={styles.muted}>Henüz etkinlik yok.</Text>
            ) : (
              upcomingEvents.map((item) => (
                <TouchableOpacity key={item.id} onPress={() => goCampusEventDetail(navigation, item)}>
                  <View style={styles.eventRow}>
                    <Text style={styles.itemText}>{item.title}</Text>
                    <Text style={styles.eventRel}>{formatRelativeEvent(item.date)}</Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </CampusCard>

          <CampusCard>
            <Text style={styles.section}>Son duyurular</Text>
            {latestAnnouncements.length === 0 ? (
              <Text style={styles.muted}>Henüz duyuru yok.</Text>
            ) : (
              latestAnnouncements.map((item) => (
                <TouchableOpacity key={item.id} onPress={() => goCampusAnnouncementDetail(navigation, item)}>
                  <Text style={styles.itemText}>{item.title}</Text>
                </TouchableOpacity>
              ))
            )}
          </CampusCard>
        </>
      )}
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  container: { flex: 1, backgroundColor: "transparent" },
  content: { padding: 16, paddingBottom: 28 },
  guideLead: { color: CAMPUS_COLORS.subtext, fontSize: 13, lineHeight: 19, marginBottom: 12 },
  guideBlock: { marginTop: 10, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: CAMPUS_COLORS.border },
  guideBlockFirst: { marginTop: 0, paddingTop: 0, borderTopWidth: 0 },
  guideTitle: { color: CAMPUS_COLORS.text, fontWeight: "800", fontSize: 15, marginBottom: 6 },
  guideBody: { color: CAMPUS_COLORS.subtext, fontSize: 14, lineHeight: 21 },
  hero: {
    minHeight: 142,
    borderRadius: 18,
    marginBottom: 14,
    overflow: "hidden",
  },
  heroImg: { borderRadius: 18 },
  heroGradient: {
    flex: 1,
    justifyContent: "flex-end",
    borderRadius: 18,
  },
  heroTextWrap: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 48,
  },
  heroOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 20,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  heroSubtitle: {
    marginTop: 6,
    lineHeight: 22,
  },
  heroTitleOnDark: {
    color: "#FFFFFF",
    fontSize: 26,
    textShadowColor: "rgba(0,0,0,0.45)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  heroSubtitleOnDark: {
    color: "rgba(255,255,255,0.95)",
    fontSize: 15,
    fontWeight: "600",
    textShadowColor: "rgba(0,0,0,0.4)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  upNextCard: {
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  upNextHead: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  upNextIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: CAMPUS_COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  upNextHeadTitle: { color: CAMPUS_COLORS.text, fontWeight: "800", fontSize: 16 },
  upNextHeadSub: { color: CAMPUS_COLORS.subtext, fontSize: 12, marginTop: 2 },
  upNextLabel: { color: CAMPUS_COLORS.subtext, fontSize: 12, fontWeight: "700", marginBottom: 4 },
  upNextTitle: { color: CAMPUS_COLORS.text, fontSize: 17, fontWeight: "700", lineHeight: 22 },
  upNextMeta: { color: CAMPUS_COLORS.subtext, marginTop: 8, fontSize: 14 },
  upNextMuted: { color: CAMPUS_COLORS.subtext, fontSize: 14, lineHeight: 20 },
  upNextDoneRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  statusDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: CAMPUS_COLORS.success },
  upNextDoneText: { color: CAMPUS_COLORS.text, fontSize: 15, fontWeight: "600" },
  progressTrack: {
    height: 8,
    borderRadius: 6,
    backgroundColor: CAMPUS_COLORS.cardMuted,
    marginTop: 14,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 6,
    backgroundColor: CAMPUS_COLORS.primary,
  },
  upNextEnds: { color: CAMPUS_COLORS.subtext, fontSize: 13, marginTop: 8, fontWeight: "600" },
  insightTitle: { color: CAMPUS_COLORS.text, fontSize: 17, fontWeight: "800", marginBottom: 10 },
  insightStats: { color: CAMPUS_COLORS.primary, fontSize: 13, fontWeight: "700", marginTop: 12 },
  linkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
    alignSelf: "flex-start",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: CAMPUS_COLORS.primarySoft,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  linkBtnText: { color: CAMPUS_COLORS.primary, fontWeight: "800", fontSize: 14 },
  actions: { marginBottom: 12 },
  actionBtn: {
    backgroundColor: CAMPUS_COLORS.card,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  actionRow: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  actionText: { color: CAMPUS_COLORS.text, fontWeight: "700", flex: 1 },
  notifBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: CAMPUS_COLORS.danger,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  notifBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  feedbackBtn: {
    backgroundColor: CAMPUS_COLORS.primary,
    borderColor: CAMPUS_COLORS.primary,
  },
  feedbackBtnText: { color: "#fff", fontWeight: "700" },
  headerLogout: { marginRight: 12, paddingVertical: 6 },
  headerLogoutText: { color: CAMPUS_COLORS.subtext, fontSize: 14, fontWeight: "600" },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  section: { color: CAMPUS_COLORS.text, fontWeight: "800", marginBottom: 10, fontSize: 15 },
  itemText: { color: CAMPUS_COLORS.text, marginBottom: 8, lineHeight: 20 },
  eventRow: { marginBottom: 10 },
  eventRel: { color: CAMPUS_COLORS.primary, fontSize: 12, fontWeight: "700", marginTop: 2 },
  muted: { color: CAMPUS_COLORS.subtext },
});
