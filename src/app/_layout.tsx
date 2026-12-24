import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { AuthProvider, useAuth } from "../constants/authcontext";
import { NotificationProvider } from "../constants/notificationcontext";
import { OrderProvider } from "../constants/ordercontext";
import { getPalette } from "../constants/palette";
import { ThemeProvider, useTheme } from "../constants/themecontext";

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

  useEffect(() => {
    // RULE 1: masih membaca sesi tersimpan -> jangan redirect dulu
    if (isLoading) return;

    const inAuthGroup = segments[0] === "(auth)";

    if (!session && !inAuthGroup) {
      // RULE 2 & 4: belum login (atau baru logout) tapi di halaman aplikasi -> ke login
      router.replace("/login");
    } else if (session && inAuthGroup) {
      // RULE 3: sudah login tapi masih di halaman login -> ke Home
      router.replace("/");
    }
  }, [session, isLoading, segments]);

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
      </Stack>

      {/* Layar loading selama sesi tersimpan dibaca, supaya tidak berkedip */}
      {isLoading ? (
        <View style={[loadingStyles.overlay, { backgroundColor: c.bg }]}>
          <ActivityIndicator size="large" color={c.primary} />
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
    backgroundColor: "#f6f0f4",
    alignItems: "center",
    justifyContent: "center",
  },
});
