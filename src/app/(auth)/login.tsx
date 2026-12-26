import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { GlassBackground, GlassFill } from "../../components/Glass";
import { getPalette } from "../../constants/palette";
import { useTheme } from "../../constants/themecontext";
import { supabase } from "../../lib/supabase";
import { showOnboardingAgain } from "../../services/onboarding"; // FITUR ONBOARDING

// Ubah pesan error Supabase (bahasa Inggris) menjadi bahasa Indonesia
const translateError = (message: string): string => {
  if (message.includes("Invalid login credentials"))
    return "Email atau password salah.";
  if (message.includes("User already registered"))
    return "Email sudah terdaftar. Silakan masuk.";
  if (message.includes("Email not confirmed"))
    return "Email belum dikonfirmasi. Cek kotak masuk email kamu.";
  if (
    message.includes("Network request failed") ||
    message.includes("Failed to fetch")
  ) {
    return "Tidak bisa terhubung ke server. Cek koneksi internet.";
  }
  return message;
};

export default function LoginPage() {
  const { darkMode } = useTheme();

  // ---------- STATE ----------
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isRegistering, setIsRegistering] = useState(false); // false = Masuk, true = Daftar
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [showPassword, setShowPassword] = useState(false); // lihat / sembunyikan password

  // ---------- SUPABASE AUTH FLOW ----------
  const handleAuth = async () => {
    const cleanEmail = email.trim(); // hapus spasi tak terlihat
    const cleanName = fullName.trim();

    // Validasi sederhana sebelum mengirim ke server
    if (isRegistering && cleanName === "") {
      setIsError(true);
      setMessage("Nama wajib diisi.");
      return;
    }
    if (cleanEmail === "" || password.length < 6) {
      setIsError(true);
      setMessage("Isi email dan password (minimal 6 karakter).");
      return;
    }

    setLoading(true); // tampilkan loading + cegah tombol ditekan berkali-kali
    setMessage("");
    try {
      if (isRegistering) {
        // DAFTAR (Sign Up) + nama disimpan sebagai metadata
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { full_name: cleanName } },
        });
        if (error) throw error;

        if (!data.session) {
          // "Confirm email" di Supabase masih aktif -> harus konfirmasi dulu
          setIsError(false);
          setMessage(
            "Pendaftaran berhasil! Cek email untuk konfirmasi, lalu masuk.",
          );
          setIsRegistering(false);
        }
        // Kalau session langsung ada, route guard otomatis membuka Home
      } else {
        // MASUK (Sign In)
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
        // Berhasil -> onAuthStateChange di AuthContext -> route guard membuka Home
      }
    } catch (err) {
      setIsError(true);
      setMessage(
        translateError(
          err instanceof Error ? err.message : "Terjadi kesalahan.",
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setIsRegistering((prev) => !prev);
    setMessage("");
  };

  const c = getPalette(darkMode);
  const inputBox = [
    styles.inputBox,
    { backgroundColor: c.surfaceAlt, borderColor: c.border },
  ];

  return (
    <View style={{ flex: 1 }}>
      <GlassBackground />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* ---------- HERO ---------- */}
        <View style={[styles.hero, { backgroundColor: c.hero }]}>
          <View style={styles.bubbleBig} />
          <View style={styles.bubbleSmall} />
          <View style={styles.logo}>
            <Ionicons name="print" size={30} color="#14213D" />
          </View>
          <Text style={styles.title}>KlikPrint</Text>
          <Text style={[styles.subtitle, { color: c.heroMuted }]}>
            {isRegistering
              ? "Buat akun untuk mulai mencetak"
              : "Masuk untuk melanjutkan"}
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: c.surface,
              boxShadow: c.shadow,
              borderWidth: 1,
              borderColor: c.border,
              overflow: "hidden",
            },
          ]}
        >
          <GlassFill />
          {/* Tab Masuk / Daftar */}
          <View style={[styles.tabs, { backgroundColor: c.surfaceAlt }]}>
            {[false, true].map((mode) => {
              const active = isRegistering === mode;
              return (
                <Pressable
                  key={String(mode)}
                  style={[
                    styles.tab,
                    active && {
                      backgroundColor: c.surface,
                      boxShadow: c.shadow,
                    },
                  ]}
                  onPress={() => (active ? null : switchMode())}
                  disabled={loading}
                >
                  <Text
                    style={[
                      styles.tabText,
                      { color: active ? c.text : c.muted },
                    ]}
                  >
                    {mode ? "Daftar" : "Masuk"}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {isRegistering ? (
            <>
              <Text style={[styles.label, { color: c.text }]}>Nama</Text>
              <View style={inputBox}>
                <Ionicons name="person-outline" size={18} color={c.muted} />
                <TextInput
                  style={[styles.input, { color: c.text }]}
                  placeholder="Nama lengkap"
                  placeholderTextColor={c.muted}
                  value={fullName}
                  onChangeText={setFullName}
                  editable={!loading}
                />
              </View>
            </>
          ) : null}

          <Text style={[styles.label, { color: c.text }]}>Email</Text>
          <View style={inputBox}>
            <Ionicons name="mail-outline" size={18} color={c.muted} />
            <TextInput
              style={[styles.input, { color: c.text }]}
              placeholder="nama@email.com"
              placeholderTextColor={c.muted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />
          </View>

          <Text style={[styles.label, { color: c.text }]}>Password</Text>
          <View style={inputBox}>
            <Ionicons name="lock-closed-outline" size={18} color={c.muted} />
            <TextInput
              style={[styles.input, { color: c.text }]}
              placeholder="Minimal 6 karakter"
              placeholderTextColor={c.muted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              editable={!loading}
            />
            <Pressable
              onPress={() => setShowPassword((prev) => !prev)}
              hitSlop={10}
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={18}
                color={c.muted}
              />
            </Pressable>
          </View>

          <Pressable
            style={[
              styles.button,
              { backgroundColor: c.primary },
              loading && { opacity: 0.6 },
            ]}
            onPress={handleAuth}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={c.onPrimary} />
            ) : (
              <Text style={[styles.buttonText, { color: c.onPrimary }]}>
                {isRegistering ? "Daftar" : "Masuk"}
              </Text>
            )}
          </Pressable>

          {message ? (
            <View
              style={[
                styles.message,
                { backgroundColor: isError ? c.dangerSoft : c.successSoft },
              ]}
            >
              <Ionicons
                name={isError ? "alert-circle" : "checkmark-circle"}
                size={16}
                color={isError ? c.danger : c.success}
              />
              <Text
                style={[
                  styles.messageText,
                  { color: isError ? c.danger : c.success },
                ]}
              >
                {message}
              </Text>
            </View>
          ) : null}

          <Pressable
            onPress={switchMode}
            disabled={loading}
            style={styles.switch}
          >
            <Text style={{ color: c.muted }}>
              {isRegistering ? "Sudah punya akun? " : "Belum punya akun? "}
              <Text style={[styles.link, { color: c.primary }]}>
                {isRegistering ? "Masuk di sini" : "Daftar di sini"}
              </Text>
            </Text>
          </Pressable>

          {/* FITUR ONBOARDING: buka lagi slide pengenalan (berguna saat demo) */}
          <Pressable
            onPress={showOnboardingAgain}
            disabled={loading}
            style={styles.switch}
          >
            <Text style={[styles.link, { color: c.muted }]}>
              Lihat pengenalan aplikasi
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, paddingBottom: 32 },
  hero: {
    paddingTop: 72,
    paddingBottom: 72,
    alignItems: "center",
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: "hidden",
  },
  bubbleBig: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    top: -90,
    right: -70,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  bubbleSmall: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: 70,
    bottom: -50,
    left: -40,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: "#FBF5EA",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { color: "#FFFFFF", fontSize: 30, fontWeight: "800", marginTop: 14 },
  subtitle: { fontSize: 14, marginTop: 4 },
  card: { marginHorizontal: 20, marginTop: -40, padding: 20, borderRadius: 24 },
  tabs: { flexDirection: "row", padding: 4, borderRadius: 14, marginBottom: 6 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: "center" },
  tabText: { fontWeight: "800", fontSize: 14 },
  label: { fontSize: 13, fontWeight: "700", marginTop: 14, marginBottom: 6 },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  input: { flex: 1, minWidth: 0, paddingVertical: 13, fontSize: 15 },
  button: {
    padding: 15,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 22,
  },
  buttonText: { fontWeight: "800", fontSize: 15 },
  message: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 12,
    marginTop: 14,
  },
  messageText: { flex: 1, fontSize: 13 },
  switch: { marginTop: 18, alignItems: "center" },
  link: { fontWeight: "700" },
});
