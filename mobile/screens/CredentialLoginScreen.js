import React, { useEffect, useState } from "react";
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
import HkuLogoBadge from "../components/HkuLogoBadge";
import HkuObsHeader from "../components/HkuObsHeader";
import { LOGIN_LANG } from "../constants/loginLocales";

const BG = "#eceff4";
const CARD = "#ffffff";
const NAVY = "#1a237e";
const BLUE = "#1565c0";

const DEMO_STUDENT = [
  { label: "Demo öğrenci", email: "student@smartcampus.local", password: "Student123!" },
  { label: "Toplu (e-posta)", email: "ogr0001@bulk.hku.local", password: "Student123!" },
  { label: "Toplu (öğrenci no)", email: "HKU-000001", password: "Student123!" },
];

const DEMO_STAFF = [
  { label: "Yönetim", email: "admin@smartcampus.local", password: "Admin123!" },
  { label: "Akademisyen", email: "faculty@smartcampus.local", password: "Faculty123!" },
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

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert(
        uiLang === "en" ? "Missing" : "Eksik alan",
        uiLang === "en" ? "Enter username and password." : "Kullanıcı adı ve şifre girin."
      );
      return;
    }

    try {
      setLoading(true);
      const rawLogin = email.trim();
      const loginField = rawLogin.includes("@") ? rawLogin.toLowerCase() : rawLogin;

      const response = await axios.post(
        `${API_BASE_URL}/api/auth/login`,
        {
          email: loginField,
          password: String(password).replace(/^\uFEFF/, "").trim(),
        },
        { timeout: 15000 }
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
      // replace() yalnızca mevcut ekranı değiştirir; LoginHub stack'te kalır ve geri tuşu girişe döner.
      navigation.reset({ index: 0, routes: [{ name: getHomeRouteForRole(role) }] });
    } catch (error) {
      const isNetwork =
        error.message === "Network Error" ||
        error.code === "ECONNABORTED" ||
        !error.response;
      const status = error.response?.status;
      const data = error.response?.data;
      const serverMsg = data?.message;
      const serverTech = data?.error;
      let detail = serverMsg || data?.error || error.message || "Giriş başarısız.";
      if (status === 401) {
        detail = uiLang === "en" ? "Invalid username or password." : "Kullanıcı adı veya şifre hatalı.";
      } else if (serverTech && typeof serverTech === "string" && serverTech !== detail) {
        detail = `${detail}\n\n${serverTech}`;
      }
      Alert.alert(
        uiLang === "en" ? "Sign-in error" : "Giriş hatası",
        isNetwork
          ? uiLang === "en"
            ? `Network: check EXPO_PUBLIC_API_URL and reachability.\nURL: ${API_BASE_URL}\nTry opening ${API_BASE_URL}/ in your phone browser.`
            : `Bağlantı: EXPO_PUBLIC_API_URL ve ağ erişimini kontrol edin.\nURL: ${API_BASE_URL}\nTelefon tarayıcısında ${API_BASE_URL}/ adresini açmayı deneyin.`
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
              <Pressable style={styles.back} onPress={() => navigation.goBack()}>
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
                  <Text style={styles.demoChipText}>
                    {d.label}: {d.email}
                  </Text>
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
  back: {},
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
});
