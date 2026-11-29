
import { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";

import { ThemeProvider } from "../context/themecontext";
import {
  AuthProvider,
  useAuth,
} from "../context/AuthContext";

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const segments = useSegments() as string[];
  const router = useRouter();

  // Mengecek apakah pengguna berada di halaman login
  const inAuthGroup = segments[0] === "(auth)";

  useEffect(() => {
    if (isLoading) return;

    if (!user && !inAuthGroup) {
      router.replace("/(auth)/login" as never);
    } else if (user && inAuthGroup) {
      router.replace("/");
    }
  }, [user, isLoading, inAuthGroup, router]);

  if (isLoading) {
    return null;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="index" />
      <Stack.Screen name="orders/[id]" />
      <Stack.Screen name="explore" />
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
