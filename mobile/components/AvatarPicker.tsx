/**
 * Yuvarlak profil avatarı — Campus Hub
 * Galeri → önizleme → sunucuya yükleme
 */

import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CAMPUS_COLORS from "../constants/campusColors";
import {
  initialsFromName,
  pickAvatarFromLibrary,
  removeAvatarOnServer,
  resolveAvatarUri,
  uploadAvatarSmart,
  type AvatarUser,
} from "../utils/avatarUpload";

export type AvatarPickerProps = {
  user: AvatarUser;
  size?: number;
  onUserChange?: (user: AvatarUser) => void;
  style?: ViewStyle;
};

export default function AvatarPicker({ user, size = 112, onUserChange, style }: AvatarPickerProps) {
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [uploading, setUploading] = useState(false);

  const serverUri = resolveAvatarUri(user?.avatarUrl);
  const displayUri = localUri || serverUri;
  const initials = initialsFromName(user?.name);
  const showInitials = !displayUri || imageFailed;

  useEffect(() => {
    setImageFailed(false);
  }, [user?.avatarUrl, user?.id, localUri]);

  const openPicker = useCallback(async () => {
    if (uploading) return;
    try {
      setUploading(true);
      const picked = await pickAvatarFromLibrary();
      if (!picked) return;

      setLocalUri(picked.uri);
      const updated = await uploadAvatarSmart(picked);
      if (updated) {
        onUserChange?.(updated);
        setLocalUri(null);
        Alert.alert("Tamam", "Profil fotoğrafı güncellendi.");
      }
    } catch (e) {
      setLocalUri(null);
      const msg = e instanceof Error ? e.message : "Yükleme başarısız.";
      Alert.alert("Hata", msg);
    } finally {
      setUploading(false);
    }
  }, [onUserChange, uploading]);

  const onLongPressMenu = () => {
    if (uploading) return;
    Alert.alert("Profil fotoğrafı", undefined, [
      { text: "Galeriden seç", onPress: () => openPicker() },
      {
        text: "Fotoğrafı kaldır",
        style: "destructive",
        onPress: async () => {
          try {
            setUploading(true);
            const updated = await removeAvatarOnServer();
            setLocalUri(null);
            if (updated) onUserChange?.(updated);
          } catch (e) {
            Alert.alert("Hata", e instanceof Error ? e.message : "İşlem başarısız.");
          } finally {
            setUploading(false);
          }
        },
      },
      { text: "İptal", style: "cancel" },
    ]);
  };

  const radius = size / 2;

  return (
    <View style={[styles.wrap, style]}>
      <Pressable
        onPress={openPicker}
        onLongPress={onLongPressMenu}
        disabled={uploading}
        style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Profil fotoğrafını değiştir"
      >
        <View
          style={[
            styles.shadow,
            {
              width: size,
              height: size,
              borderRadius: radius,
            },
          ]}
        >
          <View style={[styles.ring, { width: size, height: size, borderRadius: radius }]}>
            {showInitials ? (
              <LinearGradient
                colors={[CAMPUS_COLORS.primary, "#1e3a8a"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.fill, { borderRadius: radius }]}
              >
                {uploading ? (
                  <ActivityIndicator color="#fff" size="large" />
                ) : (
                  <Text style={[styles.initials, { fontSize: size * 0.32 }]}>{initials}</Text>
                )}
              </LinearGradient>
            ) : (
              <Image
                source={{ uri: displayUri! }}
                style={[styles.fill, { borderRadius: radius }]}
                resizeMode="cover"
                onError={() => setImageFailed(true)}
              />
            )}
            {uploading && !showInitials ? (
              <View style={styles.loadingOverlay}>
                <ActivityIndicator color="#fff" />
              </View>
            ) : null}
            <View style={styles.cameraBadge}>
              <MaterialCommunityIcons name="camera" size={size * 0.16} color="#fff" />
            </View>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center" },
  pressable: { alignItems: "center" },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  shadow: {
    ...Platform.select({
      ios: {
        shadowColor: "#0f172a",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.22,
        shadowRadius: 10,
      },
      android: { elevation: 8 },
      default: {},
    }),
  },
  ring: {
    overflow: "hidden",
    borderWidth: 3,
    borderColor: "#fff",
    backgroundColor: CAMPUS_COLORS.cardMuted,
  },
  fill: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    color: "#fff",
    fontWeight: "900",
    letterSpacing: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15,23,42,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  cameraBadge: {
    position: "absolute",
    right: 4,
    bottom: 4,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: CAMPUS_COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
});
