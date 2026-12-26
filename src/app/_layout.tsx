import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import AppLock from "../components/AppLock"; // FITUR KUNCI SIDIK JARI / FACE ID
import { AuthProvider, useAuth } from "../constants/authcontext";
import { NotificationProvider } from "../constants/notificationcontext";
import { OrderProvider } from "../constants/ordercontext";
import { getPalette } from "../constants/palette";
import { ThemeProvider, useTheme } from "../constants/themecontext";
import { loadOnboarded, useOnboarded } from "../services/onboarding"; // FITUR ONBOARDING

// SPLASH SCREEN: logo KlikPrint tetap tampil sampai sesi login selesai dibaca
// (tanpa ini splash langsung hilang begitu JavaScript siap, lalu layar kosong)
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 400, fade: true });

// =====================================================================
// ROUTE PROTECTION GUARD
// Mengecek status login setiap kali sesi atau halaman aktif berubah.
// =====================================================================
function RootNavigator() {
  const { session, isLoading } = useAuth();
  const segments = useSegments(); // contoh: ["(auth)", "login"] atau ["orders", "new"]
  const router = useRouter();
  const { darkMode } = useTheme();
  const c = getPalette(darkMode);
  const onboarded = useOnboarded(); // null = penanda onboarding belum dibaca
  const booting = isLoading || onboarded === null;

  // FITUR ONBOARDING: baca penanda "pengenalan sudah dilihat" sekali saat dibuka
  useEffect(() => {
    loadOnboarded();
  }, []);

  // Sesi & penanda onboarding sudah terbaca -> tutup splash (dengan efek fade)
  useEffect(() => {
    if (!booting) SplashScreen.hideAsync().catch(() => {});
  }, [booting]);

  useEffect(() => {
    // RULE 1: masih membaca sesi tersimpan -> jangan redirect dulu
    if (booting) return;

    // FITUR ONBOARDING: belum pernah melihat pengenalan -> tampilkan dulu
    const inOnboarding = segments[0] === "onboarding";
    if (!onboarded) {
      if (!inOnboarding) router.replace("/onboarding");
      return;
    }
    if (inOnboarding) {
      router.replace(session ? "/" : "/login");
      return;
    }

    const inAuthGroup = segments[0] === "(auth)";

    if (!session && !inAuthGroup) {
      // RULE 2 & 4: belum login (atau baru logout) tapi di halaman aplikasi -> ke login
      router.replace("/login");
    } else if (session && inAuthGroup) {
      // RULE 3: sudah login tapi masih di halaman login -> ke Home
      router.replace("/");
    }
  }, [session, booting, onboarded, segments]);

  return (
    <>
      {/* Header ikut warna tema, tanpa garis bawah, supaya terlihat modern */}
      <Stack
        screenOptions={{
          headerShown: true,
          headerStyle: { backgroundColor: c.bg },
          headerTintColor: c.text,
          headerTitleStyle: { fontWeight: "800" },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        <Stack.Screen
          name="index"
          options={{ title: "KlikPrint", headerShown: false }}
        />
        <Stack.Screen name="theme" options={{ title: "Tema" }} />
        <Stack.Screen
          name="orders/[id]"
          options={{ title: "Detail Pesanan" }}
        />
        <Stack.Screen
          name="orders/new"
          options={{ title: "Buat Pesanan", presentation: "modal" }}
        />
        <Stack.Screen name="delivery" options={{ title: "Cek Pengantaran" }} />
        {/* MODUL 6: Pusat Notifikasi & Pengaturan */}
        <Stack.Screen name="notifications" options={{ title: "Notifikasi" }} />
        <Stack.Screen name="settings" options={{ title: "Pengaturan" }} />
        {/* FITUR QR AMBIL: admin memindai QR pelanggan */}
        <Stack.Screen name="scan" options={{ title: "Scan QR Ambil" }} />
        {/* FITUR PENGATURAN TOKO: admin mengatur kecepatan cetak */}
        <Stack.Screen
          name="shop-settings"
          options={{ title: "Pengaturan Toko" }}
        />
        {/* FITUR LAPORAN: ringkasan pendapatan untuk admin */}
        <Stack.Screen name="report" options={{ title: "Laporan Toko" }} />
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
        {/* FITUR ONBOARDING: slide pengenalan sebelum login */}
        <Stack.Screen
          name="onboarding"
          options={{ headerShown: false, animation: "fade" }}
        />
      </Stack>

      {/* FITUR KUNCI APLIKASI: penutup sidik jari / Face ID */}
      <AppLock />

      {/* Layar loading (sama seperti splash) selama sesi tersimpan dibaca */}
      {booting ? (
        <View style={loadingStyles.overlay}>
          <Image
            source={require("../../assets/images/splash-icon.png")}
            style={loadingStyles.logo}
            resizeMode="contain"
          />
          <Text style={loadingStyles.brand}>KlikPrint</Text>
          <ActivityIndicator
            size="small"
            color="#FCA311"
            style={{ marginTop: 18 }}
          />
        </View>
      ) : null}
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <OrderProvider>
          {/* MODUL 6: token push + listener notifikasi + perutean saat diketuk */}
          <NotificationProvider>
            <RootNavigator />
          </NotificationProvider>
        </OrderProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}

const loadingStyles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#14213D", // sama dengan warna splash di app.json
    alignItems: "center",
    justifyContent: "center",
  },
  logo: { width: 200, height: 200 },
  brand: {
    color: "#FBF5EA",
    fontSize: 24,
    fontWeight: "800",
    marginTop: -12,
    letterSpacing: 0.5,
  },
});
