import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  authBotPayload,
  validateEmail,
  validateName,
  validatePassword,
} from "../utils/validation";
import axios from "axios";
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { API_BASE_URL } from "../config/apiBaseUrl";
import CAMPUS_COLORS from "../constants/campusColors";
import { getRegisterCatalog } from "../services/campusApi";

function flattenClasses(faculties) {
  const out = [];
  for (const f of faculties || []) {
    for (const d of f.departments || []) {
      const years = d.programDurationYears;
      for (const pc of d.programClasses || []) {
        out.push({
          id: pc.id,
          label: `${f.name} › ${d.name} › ${pc.classYear}. sınıf (${years} yıl)`,
        });
      }
    }
  }
  return out.sort((a, b) => a.label.localeCompare(b.label, "tr"));
}

export default function RegisterScreen({ navigation }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [faculties, setFaculties] = useState([]);
  const [classQuery, setClassQuery] = useState("");
  const [programClassId, setProgramClassId] = useState(null);
  const [banner, setBanner] = useState({ text: "", type: "success" });
  const [honeypot, setHoneypot] = useState("");
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const formOpenedAt = useRef(Date.now());

  useEffect(() => {
    let cancelled = false;
    setCatalogLoading(true);
    getRegisterCatalog()
      .then((data) => {
        if (!cancelled) setFaculties(data);
      })
      .catch(() => {
        if (!cancelled) setFaculties([]);
      })
      .finally(() => {
        if (!cancelled) setCatalogLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const classOptions = useMemo(() => flattenClasses(faculties), [faculties]);
  const filteredOptions = useMemo(() => {
    const q = classQuery.trim().toLowerCase();
    if (!q) return classOptions;
    return classOptions.filter((o) => o.label.toLowerCase().includes(q));
  }, [classOptions, classQuery]);

  const selectedLabel = useMemo(() => {
    if (!programClassId) return null;
    return classOptions.find((o) => o.id === programClassId)?.label ?? null;
  }, [classOptions, programClassId]);

  const showBanner = (text, type = "success") => {
    setBanner({ text, type });
    Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.delay(2200),
      Animated.timing(fadeAnim, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();
  };

  const handleRegister = async () => {
    if (honeypot.trim()) {
      return;
    }

    const nameCheck = validateName(name);
    if (!nameCheck.ok) {
      showBanner(nameCheck.message, "error");
      return;
    }
    const emailCheck = validateEmail(email);
    if (!emailCheck.ok) {
      showBanner(emailCheck.message, "error");
      return;
    }
    const passwordCheck = validatePassword(password);
    if (!passwordCheck.ok) {
      showBanner(passwordCheck.message, "error");
      return;
    }
    if (!programClassId) {
      showBanner("Fakülte / bölüm / sınıf seçin. Ders programı bu seçime göre açılır.", "error");
      return;
    }

    try {
      setLoading(true);

      await axios.post(
        `${API_BASE_URL}/api/auth/register`,
        {
          name: nameCheck.value,
          email: emailCheck.value,
          password: passwordCheck.value,
          programClassId,
          ...authBotPayload(formOpenedAt.current),
        },
        { timeout: 20000 }
      );

      showBanner("Hesabınız oluşturuldu. Giriş yapabilirsiniz.", "success");
      setTimeout(() => navigation.navigate("StudentLogin"), 600);
    } catch (error) {
      const isNetwork =
        error.message === "Network Error" ||
        error.code === "ECONNABORTED" ||
        !error.response;
      showBanner(
        isNetwork
          ? "Bağlantı: mobile/.env içinde EXPO_PUBLIC_API_URL bilgisayarınızın Wi-Fi IP’si olmalı. Metro’yu yeniden başlatın."
          : error.response?.data?.message || error.message || "Kayıt başarısız.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.screenWrap}>
      <View style={styles.blobA} pointerEvents="none" />
      <View style={styles.blobB} pointerEvents="none" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
          <View style={styles.brandStrip} />
          <View style={styles.brandRow}>
            <View style={styles.brandPill}>
              <Text style={styles.brandPillText}>Smart Campus</Text>
            </View>
            <Text style={styles.brandSub}>Öğrenci kaydı</Text>
          </View>

          <Text style={styles.title}>Hasan Kalyoncu Üniversitesi</Text>
          <Text style={styles.subtitle}>Aşağıdan kayıtlı olduğunuz sınıfı seçin; girişte ders programınız bu sınıfa göre gelir.</Text>

          <Animated.View
            style={[
              styles.banner,
              banner.type === "error" ? styles.bannerError : styles.bannerSuccess,
              { opacity: fadeAnim },
            ]}
          >
            <Text style={styles.bannerText}>{banner.text}</Text>
          </Animated.View>

          <Text style={styles.fieldLabel}>Ad soyad</Text>
          <TextInput
            style={styles.input}
            placeholder="Adınız Soyadınız"
            placeholderTextColor={CAMPUS_COLORS.subtext}
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.fieldLabel}>E-posta</Text>
          <TextInput
            style={styles.input}
            placeholder="ornek@email.com"
            placeholderTextColor={CAMPUS_COLORS.subtext}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          <TextInput
            style={styles.hpField}
            value={honeypot}
            onChangeText={setHoneypot}
            autoComplete="off"
            importantForAutofill="no"
            accessibilityElementsHidden
            accessible={false}
          />

          <Text style={styles.fieldLabel}>Şifre</Text>
          <View style={styles.passwordWrap}>
            <TextInput
              style={[styles.input, styles.passwordInput]}
              placeholder="En az 8 karakter, harf ve rakam"
              placeholderTextColor={CAMPUS_COLORS.subtext}
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
            />
            <Pressable onPress={() => setShowPassword((prev) => !prev)}>
              <Text style={styles.eyeText}>{showPassword ? "Gizle" : "Göster"}</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionTitle}>Kayıtlı olduğunuz sınıf</Text>
          <Text style={styles.sectionHint}>
            Smart Campus mantığı: her öğrenci bir “program sınıfı”na bağlıdır (fakülte + bölüm + kaçıncı sınıf).
          </Text>

          {catalogLoading ? (
            <ActivityIndicator style={{ marginVertical: 16 }} color={CAMPUS_COLORS.primary} />
          ) : (
            <>
              <TextInput
                style={styles.input}
                placeholder="Listede ara (ör. yazılım, mühendislik, 2. sınıf)"
                placeholderTextColor={CAMPUS_COLORS.subtext}
                value={classQuery}
                onChangeText={setClassQuery}
              />
              <ScrollView style={styles.classList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                {filteredOptions.slice(0, 400).map((opt) => (
                  <Pressable
                    key={opt.id}
                    style={[styles.classRow, programClassId === opt.id && styles.classRowOn]}
                    onPress={() => setProgramClassId(opt.id)}
                  >
                    <Text style={[styles.classRowText, programClassId === opt.id && styles.classRowTextOn]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
                {filteredOptions.length === 0 ? (
                  <Text style={styles.muted}>Katalog boş veya eşleşme yok. Sunucu ve seed’i kontrol edin.</Text>
                ) : null}
              </ScrollView>
              {selectedLabel ? (
                <View style={styles.selectedBox}>
                  <Text style={styles.selectedTitle}>Seçiminiz</Text>
                  <Text style={styles.selectedText}>{selectedLabel}</Text>
                </View>
              ) : null}
            </>
          )}

          <Pressable
            style={({ pressed }) => [
              styles.button,
              pressed && styles.buttonPressed,
              (loading || catalogLoading) && styles.buttonDisabled,
            ]}
            onPress={handleRegister}
            disabled={loading || catalogLoading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Hesap oluştur</Text>
            )}
          </Pressable>

          <Pressable onPress={() => navigation.navigate("StudentLogin")}>
            <Text style={styles.link}>
              Zaten hesabın var mı? <Text style={styles.linkStrong}>Giriş yap</Text>
            </Text>
          </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenWrap: { flex: 1, backgroundColor: CAMPUS_COLORS.background },
  flex: { flex: 1 },
  blobA: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 200,
    backgroundColor: CAMPUS_COLORS.backgroundDeep,
    opacity: 0.6,
    top: -100,
    right: -90,
  },
  blobB: {
    position: "absolute",
    width: 260,
    height: 260,
    borderRadius: 160,
    backgroundColor: "#E5D2C4",
    opacity: 0.4,
    bottom: -90,
    left: -80,
  },
  scroll: { flexGrow: 1, padding: 20, paddingTop: 28, paddingBottom: 36 },
  card: {
    backgroundColor: CAMPUS_COLORS.card,
    borderRadius: 26,
    padding: 22,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    shadowColor: "#2C1810",
    shadowOpacity: 0.1,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 6,
  },
  brandStrip: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: CAMPUS_COLORS.shellAccent,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 10,
  },
  brandPill: {
    backgroundColor: CAMPUS_COLORS.shellNavy,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginRight: 10,
  },
  brandPillText: { color: "#fff", fontSize: 11, fontWeight: "800", letterSpacing: 0.6 },
  brandSub: { color: CAMPUS_COLORS.subtext, fontSize: 12, fontWeight: "700" },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: CAMPUS_COLORS.text,
    textAlign: "left",
    letterSpacing: -0.3,
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 12,
    fontSize: 14,
    color: CAMPUS_COLORS.subtext,
    lineHeight: 20,
  },
  sectionTitle: { marginTop: 8, fontSize: 15, fontWeight: "800", color: CAMPUS_COLORS.text },
  sectionHint: { marginTop: 4, marginBottom: 8, fontSize: 12, color: CAMPUS_COLORS.subtext, lineHeight: 18 },
  fieldLabel: { fontSize: 12, fontWeight: "700", color: CAMPUS_COLORS.subtext, marginBottom: 6, marginTop: 4 },
  banner: {
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  bannerSuccess: { backgroundColor: "#e6f8ee" },
  bannerError: { backgroundColor: "#fdecec" },
  bannerText: { color: CAMPUS_COLORS.text, fontSize: 13, textAlign: "center" },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
    backgroundColor: CAMPUS_COLORS.cardMuted,
    color: CAMPUS_COLORS.text,
    fontSize: 15,
  },
  passwordWrap: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  passwordInput: { flex: 1, marginBottom: 0 },
  eyeText: { marginLeft: 10, color: CAMPUS_COLORS.primaryDark, fontWeight: "600", fontSize: 13 },
  classList: {
    maxHeight: 220,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
    borderRadius: 16,
    backgroundColor: CAMPUS_COLORS.cardMuted,
  },
  classRow: { paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: CAMPUS_COLORS.border },
  classRowOn: { backgroundColor: CAMPUS_COLORS.primarySoft },
  classRowText: { fontSize: 13, color: CAMPUS_COLORS.text, lineHeight: 18 },
  classRowTextOn: { color: CAMPUS_COLORS.primaryDark, fontWeight: "700" },
  muted: { padding: 12, color: CAMPUS_COLORS.subtext, fontSize: 13 },
  selectedBox: {
    backgroundColor: CAMPUS_COLORS.primarySoft,
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: CAMPUS_COLORS.border,
  },
  selectedTitle: { fontSize: 12, fontWeight: "800", color: CAMPUS_COLORS.primaryDark, marginBottom: 4 },
  selectedText: { fontSize: 13, color: CAMPUS_COLORS.text, lineHeight: 18 },
  button: {
    marginTop: 10,
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: CAMPUS_COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#8A3E26",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  buttonPressed: { opacity: 0.9 },
  buttonDisabled: { opacity: 0.65 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  link: { textAlign: "center", marginTop: 18, color: CAMPUS_COLORS.subtext, fontSize: 14 },
  linkStrong: { color: CAMPUS_COLORS.primaryDark, fontWeight: "800" },
  hpField: {
    position: "absolute",
    left: -9999,
    width: 1,
    height: 1,
    opacity: 0,
  },
});
