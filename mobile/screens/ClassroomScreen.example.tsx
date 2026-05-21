/**
 * ÖRNEK — TypeScript ClassroomScreen (Smart Campus)
 * Canlı projede: CampusClassroomsScreen.js + campusApi.getCampusClassroomsStatus()
 *
 * Kurallar: fakülte filtresi (API), DOLU/BOŞ, 60 sn yenileme, timeline çubuğu.
 */

import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { ClassroomRoomDto, ClassroomsStatusResponse } from "../types/classrooms";

const COLORS = {
  bg: "#f1f5f9",
  card: "#ffffff",
  text: "#0f172a",
  sub: "#64748b",
  busy: "#dc2626",
  busyBg: "#fef2f2",
  free: "#16a34a",
  freeBg: "#f0fdf4",
  primary: "#2f4ecf",
  border: "#e2e8f0",
};

async function fetchClassroomsStatus(token: string): Promise<ClassroomsStatusResponse> {
  const base = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3001";
  const res = await fetch(`${base}/api/schedule/classrooms/status`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Sınıflar yüklenemedi");
  return res.json();
}

function TimelineBar({ ratio, busy }: { ratio: number; busy: boolean }) {
  const pct = Math.round(ratio * 100);
  return (
    <View style={styles.timelineWrap}>
      <View style={styles.timelineTrack}>
        <View
          style={[
            styles.timelineFill,
            { width: `${pct}%`, backgroundColor: busy ? COLORS.busy : COLORS.free },
          ]}
        />
      </View>
      <Text style={styles.timelineCaption}>Bugünkü doluluk · %{pct} dolu saat</Text>
    </View>
  );
}

function ClassroomCard({ room }: { room: ClassroomRoomDto }) {
  const busy = room.computed?.status === "busy";
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View>
          <Text style={styles.roomName}>{room.name}</Text>
          {room.floorLabel ? <Text style={styles.floor}>{room.floorLabel}</Text> : null}
          {room.faculty ? <Text style={styles.faculty}>{room.faculty}</Text> : null}
        </View>
        <View style={[styles.pill, busy ? styles.pillBusy : styles.pillFree]}>
          <Text style={[styles.pillText, busy ? styles.pillTextBusy : styles.pillTextFree]}>
            {busy ? "DOLU" : "BOŞ"}
          </Text>
        </View>
      </View>

      <View style={[styles.banner, busy ? styles.bannerBusy : styles.bannerFree]}>
        <Text style={[styles.bannerText, busy ? styles.bannerTextBusy : styles.bannerTextFree]}>
          {room.statusLabel}
        </Text>
      </View>

      <TimelineBar ratio={room.timelineBusyRatio ?? 0} busy={busy} />

      <Pressable style={styles.expandHint}>
        <Text style={styles.expandHintText}>
          Saatlik çizelge ({room.hourlySlots?.length ?? 0} saat) — dokunun
        </Text>
      </Pressable>
    </View>
  );
}

type Props = { accessToken: string };

export default function ClassroomScreen({ accessToken }: Props) {
  const [data, setData] = useState<ClassroomsStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const refreshSec = useRef(60);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const payload = await fetchClassroomsStatus(accessToken);
        refreshSec.current = payload.refreshIntervalSec || 60;
        setData(payload);
      } finally {
        setLoading(false);
      }
    },
    [accessToken]
  );

  useFocusEffect(
    useCallback(() => {
      load(false);
      const id = setInterval(() => load(true), refreshSec.current * 1000);
      return () => clearInterval(id);
    }, [load])
  );

  if (loading && !data) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  const busyCount = data?.rooms.filter((r) => r.computed?.status === "busy").length ?? 0;
  const freeCount = (data?.rooms.length ?? 0) - busyCount;

  return (
    <View style={styles.screen}>
      <Text style={styles.head}>Sınıflar</Text>
      <Text style={styles.subHead}>
        {data?.todayLabel} · {busyCount} dolu / {freeCount} boş · fakülte filtresi aktif
      </Text>
      <FlatList
        data={data?.rooms ?? []}
        keyExtractor={(item) => item.name}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <ClassroomCard room={item} />}
        ListEmptyComponent={<Text style={styles.empty}>Bu fakültede derslik bulunamadı.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  head: { fontSize: 22, fontWeight: "800", color: COLORS.text, padding: 16, paddingBottom: 4 },
  subHead: { fontSize: 13, color: COLORS.sub, paddingHorizontal: 16, marginBottom: 8 },
  list: { padding: 16, paddingBottom: 32, gap: 12 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  roomName: { fontSize: 17, fontWeight: "800", color: COLORS.text },
  floor: { fontSize: 13, color: COLORS.sub, marginTop: 2 },
  faculty: { fontSize: 12, color: COLORS.sub, marginTop: 4 },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  pillBusy: { backgroundColor: COLORS.busyBg, borderColor: COLORS.busy },
  pillFree: { backgroundColor: COLORS.freeBg, borderColor: COLORS.free },
  pillText: { fontSize: 12, fontWeight: "800" },
  pillTextBusy: { color: COLORS.busy },
  pillTextFree: { color: COLORS.free },
  banner: { marginTop: 12, padding: 12, borderRadius: 10, borderWidth: 1 },
  bannerBusy: { backgroundColor: COLORS.busyBg, borderColor: COLORS.busy },
  bannerFree: { backgroundColor: COLORS.freeBg, borderColor: COLORS.free },
  bannerText: { fontSize: 14, fontWeight: "700", lineHeight: 20 },
  bannerTextBusy: { color: "#b91c1c" },
  bannerTextFree: { color: "#166534" },
  timelineWrap: { marginTop: 12 },
  timelineTrack: { height: 8, borderRadius: 4, backgroundColor: COLORS.border, overflow: "hidden" },
  timelineFill: { height: "100%" },
  timelineCaption: { marginTop: 6, fontSize: 11, color: COLORS.sub, fontWeight: "600" },
  expandHint: { marginTop: 10 },
  expandHintText: { fontSize: 12, color: COLORS.primary, fontWeight: "700" },
  empty: { textAlign: "center", color: COLORS.sub, marginTop: 24 },
});
