import { useEffect } from "react";
import { Stack, useRouter, useSegments, Href } from "expo-router";
import * as Notifications from "expo-notifications";

import { ThemeProvider } from "../context/themecontext";
import { AuthProvider, useAuth, } from "../context/AuthContext";

// Mengatur tampilan notifikasi saat aplikasi terbuka
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const segments = useSegments() as string[];
  const router = useRouter();

  // Mengecek apakah pengguna berada di halaman login
  const inAuthGroup = segments[0] === "(auth)";

  // Mengatur navigasi berdasarkan status login
  useEffect(() => {
    if (isLoading) return;

    if (!user && !inAuthGroup) {
      router.replace("/(auth)/login" as never);
    } else if (user && inAuthGroup) {
      router.replace("/");
    }
  }, [user, isLoading, inAuthGroup, router]);

  // Menangani notifikasi yang diketuk pengguna
  useEffect(() => {
    // Lewati fitur notifikasi native pada web
    if (process.env.EXPO_OS === "web") return;

    function openNotification(
      response: Notifications.NotificationResponse
    ) {
      const data = response.notification.request.content.data;
      const route = data?.route;

      if (typeof route === "string" && route.startsWith("/")) {
        router.push(route as Href);
      } else {
        router.push("/notifications" as never);
      }
    }

    // Menangani notifikasi saat aplikasi berjalan
    const subscription =
      Notifications.addNotificationResponseReceivedListener(
        openNotification
      );

    // Menangani notifikasi saat aplikasi dibuka dari kondisi tertutup
    Notifications.getLastNotificationResponseAsync().then(
      (response) => {
        if (response) {
          openNotification(response);
        }
      }
    );

    return () => subscription.remove();
  }, [router]);

  if (isLoading) { return null; }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="index" />
      <Stack.Screen name="orders/[id]" />
      <Stack.Screen name="explore" />
      <Stack.Screen name="notifications" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}