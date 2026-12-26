// =====================================================================
// FITUR KUNCI APLIKASI: layar penutup saat aplikasi dibuka / kembali dari
// latar belakang. Isi aplikasi tidak terlihat sampai sidik jari / Face ID cocok.
// Hanya aktif kalau: pengguna sudah login + kunci dinyalakan di Pengaturan.
// =====================================================================
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    AppState,
    Image,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useAuth } from "../constants/authcontext";
import {
    authenticate,
    loadAppLock,
    useAppLockEnabled,
} from "../services/biometric";

const RELOCK_AFTER_MS = 30_000; // keluar aplikasi > 30 detik -> kunci lagi

export default function AppLock() {
  const { session, signOut } = useAuth();
  const enabled = useAppLockEnabled();
  const [locked, setLocked] = useState(false);
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState(false);
  const backgroundAt = useRef<number | null>(null);
  const firstCheck = useRef(true);

  useEffect(() => {
    loadAppLock();
  }, []);

  const unlock = useCallback(async () => {
    setChecking(true);
    setFailed(false);
    try {
      const ok = await authenticate("Buka KlikPrint");
      if (ok) setLocked(false);
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setChecking(false);
    }
  }, []);

  // Saat aplikasi pertama dibuka
  useEffect(() => {
    if (enabled === null || !firstCheck.current) return;
    firstCheck.current = false;
    if (enabled && session) {
      setLocked(true);
      unlock();
    }
  }, [enabled, session, unlock]);

  // Saat aplikasi kembali dari latar belakang
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") backgroundAt.current = Date.now();
      if (state === "active" && backgroundAt.current) {
        const away = Date.now() - backgroundAt.current;
        backgroundAt.current = null;
        if (enabled && session && away > RELOCK_AFTER_MS) {
          setLocked(true);
          unlock();
        }
      }
    });
    return () => sub.remove();
  }, [enabled, session, unlock]);

  // logout / kunci dimatikan -> buka penutup
  useEffect(() => {
    if (!session || !enabled) setLocked(false);
  }, [session, enabled]);

  if (!locked) return null;

  return (
    <View style={styles.overlay}>
      <Image
        source={require("../../assets/images/splash-icon.png")}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.brand}>KlikPrint terkunci</Text>
      <Text style={styles.hint}>
        {failed
          ? "Verifikasi gagal. Coba lagi."
          : "Verifikasi sidik jari / Face ID untuk masuk."}
      </Text>

      <Pressable
        style={[styles.button, checking && { opacity: 0.6 }]}
        onPress={unlock}
        disabled={checking}
      >
        <Ionicons name="finger-print" size={22} color="#14213D" />
        <Text style={styles.buttonText}>
          {checking ? "Memverifikasi..." : "Buka Kunci"}
        </Text>
      </Pressable>

      <Pressable
        onPress={() => signOut()}
        style={{ padding: 14, marginTop: 6 }}
      >
        <Text style={styles.link}>Keluar dan masuk dengan akun lain</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#14213D",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    zIndex: 999,
    elevation: 999,
  },
  logo: { width: 150, height: 150 },
  brand: { color: "#FBF5EA", fontSize: 22, fontWeight: "800", marginTop: -6 },
  hint: {
    color: "rgba(251,245,234,0.7)",
    fontSize: 14,
    marginTop: 8,
    textAlign: "center",
  },
  button: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    backgroundColor: "#FCA311",
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 16,
    marginTop: 28,
  },
  buttonText: { color: "#14213D", fontWeight: "800", fontSize: 16 },
  link: {
    color: "rgba(251,245,234,0.75)",
    fontWeight: "600",
    textDecorationLine: "underline",
  },
});
