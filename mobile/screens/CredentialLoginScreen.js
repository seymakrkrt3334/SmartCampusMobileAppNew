import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as SecureStore from "expo-secure-store";
import { SafeAreaView } from "react-native-safe-area-context";
import { API_BASE_URL } from "../config/apiBaseUrl";
import { getHomeRouteForRole } from "../navigation/roleHome";
import { registerForPushNotificationsAsync } from "../utils/pushNotifications";
import HkuLogoBadge from "../components/HkuLogoBadge";
import HkuObsHeader from "../components/HkuObsHeader";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LOGIN_LANG } from "../constants/loginLocales";
import { safeGoBack } from "../navigation/stackHeaderOptions";
import {
  authBotPayload,
  validateLoginIdentifier,
  validatePassword,
} from "../utils/validation";

const BG = "#eceff4";
const CARD = "#ffffff";
const NAVY = "#1a237e";
const BLUE = "#1565c0";

/** Seed ile uyumlu demo şifreler (backend/utils/demoPasswords.js) */
const DEMO_STUDENT = [
  { label: "Emre Kaya (demo)", email: "student@smartcampus.local", password: "Stu!DemoMain9" },
  { label: "Toplu (e-posta)", email: "ogr0001@bulk.hku.local", password: "Ogr0001#8946" },
  { label: "Toplu (öğrenci no)", email: "HKU-000001", password: "Ogr0001#8946" },
];

const DEMO_STAFF = [
  { label: "Yönetim", email: "admin@smartcampus.local", password: "Adm!HKU2026x1" },
  { label: "Akademisyen", email: "faculty@smartcampus.local", password: "Fac!DemoMain9" },
];

export default function CredentialLoginScreen({ navigation, route }) {
  const mode = route.params?.mode === "staff" ? "staff" : "student";
  const isStudent = mode === "student";

  const [uiLang, setUiLang] = useState(route.params?.lang === "en" ? "en" : "tr");
  useEffect(() => {
    setUiLang(route.params?.lang === "en" ? "en" : "tr");
  }, [route.params?.lang]);

  const L = LOGIN_LANG[uiLang] || LOGIN_LANG.tr;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const formOpenedAt = useRef(Date.now());

  const handleLogin = async () => {
    const idCheck = validateLoginIdentifier(email, { staffMode: !isStudent });
    if (!idCheck.ok) {
      Alert.alert(uiLang === "en" ? "Invalid input" : "Geçersiz giriş", idCheck.message);
      return;
    }

    const passCheck = validatePassword(password);
    if (!passCheck.ok) {
      Alert.alert(uiLang === "en" ? "Invalid password" : "Geçersiz şifre", passCheck.message);
      return;
    }

    try {
      setLoading(true);

      const response = await axios.post(
        `${API_BASE_URL}/api/auth/login`,
        {
          email: idCheck.loginField,
          password: passCheck.value,
          staffMode: !isStudent,
          ...authBotPayload(formOpenedAt.current),
        },
        { timeout: 30000 }
      );

      const role = response.data.user.role;
      if (isStudent && role !== "STUDENT") {
        Alert.alert(
          uiLang === "en" ? "Account type" : "Hesap türü",
          uiLang === "en"
            ? "This screen is for student accounts only."
            : "Bu giriş ekranı yalnızca öğrenci hesapları içindir."
        );
        return;
      }
      if (!isStudent && role === "STUDENT") {
        Alert.alert(
          uiLang === "en" ? "Account type" : "Hesap türü",
          uiLang === "en"
            ? "Use a faculty or admin account (not a student account)."
            : "Akademisyen veya yönetim hesabı ile girin (öğrenci hesabı değil)."
        );
        return;
      }

      await SecureStore.setItemAsync("accessToken", response.data.token);
      await SecureStore.setItemAsync("userRole", role);
      registerForPushNotificationsAsync().catch(() => {});
      navigation.reset({ index: 0, routes: [{ name: getHomeRouteForRole(role) }] });
    } catch (error) {
      const isNetwork =
        error.message === "Network Error" ||
        error.code === "ECONNABORTED" ||
        error.code === "ERR_NETWORK" ||
        !error.response;
      const status = error.response?.status;
      const data = error.response?.data;
      const serverMsg = data?.message;
      const serverTech = data?.error;
      let detail = serverMsg || data?.error || error.message || "Giriş başarısız.";
      if (status === 401) {
        detail = uiLang === "en" ? "Invalid username or password." : "Kullanıcı adı veya şifre hatalı.";
      } else if (status === 429) {
        detail =
          uiLang === "en"
            ? "Too many attempts. Please wait 15 minutes."
            : "Çok fazla deneme. Lütfen 15 dakika bekleyin.";
      } else if (serverTech && typeof serverTech === "string" && serverTech !== detail) {
        detail = `${detail}\n\n${serverTech}`;
      }
      Alert.alert(
        uiLang === "en" ? "Sign-in error" : "Giriş hatası",
        isNetwork
          ? uiLang === "en"
            ? `Cannot reach the server.\n\n1) Backend running? (cd backend && npm start)\n2) Phone on same Wi-Fi as PC\n3) Open in phone browser:\n${API_BASE_URL}/\n4) Allow port 3001 in Windows Firewall\n5) Restart Metro: npm start -c`
            : `Sunucuya ulaşılamıyor.\n\n1) Backend açık mı? (backend klasöründe npm start)\n2) Telefon ve PC aynı Wi-Fi'de mi?\n3) Telefon tarayıcısında açın:\n${API_BASE_URL}/\n4) Windows Güvenlik Duvarı'nda 3001 portuna izin verin\n5) Metro'yu yeniden başlatın: npm start -c`
          : detail
      );
    } finally {
      setLoading(false);
    }
  };

  const demos = isStudent ? DEMO_STUDENT : DEMO_STAFF;

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.topSafe} edges={["top"]}>
        <HkuObsHeader
          universityName={L.headerUniv}
          rightLabel={isStudent ? L.credStudentSys : L.credStaffSys}
        />
      </SafeAreaView>
      <SafeAreaView style={styles.safe} edges={["bottom"]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.topRow}>
              <Pressable
                style={styles.back}
                onPress={() => safeGoBack(navigation)}
                accessibilityRole="button"
                accessibilityLabel="Geri"
              >
                <MaterialCommunityIcons name="arrow-left" size={22} color={BLUE} />
                <Text style={styles.backText}>{L.backHub}</Text>
              </Pressable>
              <Pressable onPress={() => setUiLang((x) => (x === "tr" ? "en" : "tr"))}>
                <Text style={styles.langMini}>{L.langSwitch}</Text>
              </Pressable>
            </View>

            <View style={styles.card}>
              <View style={styles.logoCenter}>
                <HkuLogoBadge size={72} />
              </View>
              <Text style={styles.cap}>{L.credCap}</Text>
              <Text style={styles.title}>{L.credTitle}</Text>
              <View style={styles.divider}>
                <View style={styles.divLine} />
                <Text style={styles.divText}>
                  {isStudent ? L.credDividerStudent : L.credDividerStaff}
                </Text>
                <View style={styles.divLine} />
              </View>

              <Text style={styles.label}>{L.labelUser}</Text>
              <TextInput
                style={styles.input}
                placeholder={L.phUser}
                placeholderTextColor="#90a4ae"
                keyboardType={isStudent ? "default" : "email-address"}
                autoCapitalize="none"
                autoCorrect={false}
                value={email}
                onChangeText={setEmail}
              />

              <Text style={styles.label}>{L.labelPass}</Text>
              <TextInput
                style={styles.input}
                placeholder={L.phPass}
                placeholderTextColor="#90a4ae"
                secureTextEntry
                autoCapitalize="none"
                value={password}
                onChangeText={setPassword}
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

              <Pressable
                style={[styles.loginBtn, loading && styles.loginBtnDisabled]}
                onPress={handleLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.loginBtnText}>{L.loginBtn}</Text>
                )}
              </Pressable>

              {isStudent ? (
                <Pressable onPress={() => navigation.navigate("Register", { lang: uiLang })}>
                  <Text style={styles.forgot}>{L.forgot}</Text>
                  <Text style={styles.register}>
                    {L.register} <Text style={styles.registerBold}>{L.registerBold}</Text>
                  </Text>
                </Pressable>
              ) : (
                <Text style={styles.hint}>{L.staffHint}</Text>
              )}

              <Text style={styles.demoTitle}>{L.demoTitle}</Text>
              {demos.map((d) => (
                <Pressable
                  key={d.email}
                  style={styles.demoChip}
                  onPress={() => {
                    setEmail(d.email);
                    setPassword(d.password);
                  }}
                >
                  <Text style={styles.demoChipText}>{d.label}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
      <View style={styles.footer} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  topSafe: { backgroundColor: "#1a237e" },
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { padding: 18, paddingBottom: 32 },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  back: { flexDirection: "row", alignItems: "center", gap: 4 },
  backText: { color: BLUE, fontWeight: "700", fontSize: 14 },
  langMini: { color: BLUE, fontWeight: "700", fontSize: 14 },
  footer: { height: 10, backgroundColor: NAVY },
  card: {
    backgroundColor: CARD,
    borderRadius: 6,
    padding: 22,
    borderWidth: 1,
    borderColor: "#cfd8e3",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    maxWidth: 440,
    alignSelf: "center",
    width: "100%",
  },
  logoCenter: { alignItems: "center", marginBottom: 8 },
  cap: {
    textAlign: "center",
    color: BLUE,
    fontWeight: "800",
    fontSize: 11,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  title: {
    textAlign: "center",
    color: "#37474f",
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 14,
  },
  divider: { flexDirection: "row", alignItems: "center", marginBottom: 18, gap: 10 },
  divLine: { flex: 1, height: 1, backgroundColor: "#cfd8e3" },
  divText: { color: NAVY, fontWeight: "800", fontSize: 13 },
  apiHint: { fontSize: 11, color: "#607d8b", marginBottom: 6, textAlign: "center" },
  connBtn: {
    alignSelf: "center",
    marginBottom: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BLUE,
  },
  connBtnText: { color: BLUE, fontWeight: "700", fontSize: 12 },
  label: { fontSize: 13, fontWeight: "700", color: "#455a64", marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: "#b0bec5",
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 14,
    backgroundColor: "#fff",
    color: "#263238",
  },
  loginBtn: {
    alignSelf: "flex-end",
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: BLUE,
    borderRadius: 4,
    marginBottom: 16,
    minWidth: 100,
    alignItems: "center",
  },
  loginBtnDisabled: { opacity: 0.7 },
  loginBtnText: { color: BLUE, fontWeight: "800", fontSize: 15 },
  forgot: { textAlign: "center", color: BLUE, fontSize: 13, marginBottom: 8 },
  register: { textAlign: "center", color: "#78909c", fontSize: 13 },
  registerBold: { color: BLUE, fontWeight: "800" },
  hint: { textAlign: "center", color: "#78909c", fontSize: 12, lineHeight: 18, marginBottom: 8 },
  demoTitle: { marginTop: 16, fontWeight: "800", color: "#546e7a", marginBottom: 8, fontSize: 12 },
  demoChip: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: "#f5f7fa",
    borderRadius: 6,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#e0e6ed",
  },
  demoChipText: { fontSize: 12, color: "#455a64" },
  hpField: {
    position: "absolute",
    left: -9999,
    width: 1,
    height: 1,
    opacity: 0,
  },
});
