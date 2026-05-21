import React from "react";
import { StyleSheet, Text, View } from "react-native";
import CAMPUS_COLORS from "../constants/campusColors";
import AvatarPicker from "./AvatarPicker";

function programLineFromUser(user) {
  const pc = user?.programClass;
  if (!pc?.department) return null;
  const f = pc.department.faculty?.name;
  const d = pc.department.name;
  const y = pc.classYear;
  return [f, d, `${y}. sınıf`].filter(Boolean).join(" · ");
}

/**
 * Öğrenci profil kartı — AvatarPicker (galeri + yükleme).
 */
export default function StudentProfileCard({ user, onUserChange, compact = false }) {
  if (!user) return null;

  const progLine = programLineFromUser(user);
  const avatarSize = compact ? 72 : 112;

  return (
    <View style={[styles.block, compact && styles.blockCompact]}>
      <AvatarPicker user={user} size={avatarSize} onUserChange={onUserChange} />
      <Text style={styles.hint}>Fotoğraf için dokunun · uzun bas: kaldır</Text>
      <Text style={[styles.profileName, compact && styles.profileNameCompact]}>{user.name}</Text>
      {user.studentNumber ? (
        <Text style={styles.profileStudentNo}>{user.studentNumber}</Text>
      ) : null}
      {progLine ? <Text style={styles.profileProgram}>{progLine}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    alignItems: "center",
    paddingVertical: 22,
    paddingHorizontal: 16,
    marginBottom: 12,
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  blockCompact: {
    paddingVertical: 16,
    marginBottom: 16,
  },
  hint: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: "600",
    color: CAMPUS_COLORS.subtext,
    textAlign: "center",
  },
  profileName: {
    marginTop: 8,
    fontSize: 20,
    fontWeight: "800",
    color: CAMPUS_COLORS.text,
    textAlign: "center",
  },
  profileNameCompact: { fontSize: 18, marginTop: 6 },
  profileStudentNo: { marginTop: 6, fontSize: 14, fontWeight: "700", color: CAMPUS_COLORS.primary },
  profileProgram: {
    marginTop: 8,
    fontSize: 14,
    color: CAMPUS_COLORS.text,
    textAlign: "center",
    lineHeight: 20,
    fontWeight: "600",
  },
});
