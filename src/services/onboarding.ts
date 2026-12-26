// =====================================================================
// FITUR ONBOARDING: penanda "pengenalan aplikasi sudah dilihat"
// Disimpan di HP (SecureStore; di web pakai localStorage), jadi slide
// pengenalan hanya muncul SEKALI saat aplikasi pertama kali dibuka.
// State dibagikan ke _layout.tsx lewat useSyncExternalStore.
// =====================================================================
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

const KEY = "kp_onboarded";
const isWeb = Platform.OS === "web";
const hasWindow = typeof window !== "undefined";

let onboarded: boolean | null = null; // null = belum dibaca dari penyimpanan
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function readFlag(): Promise<string | null> {
  if (isWeb) return hasWindow ? window.localStorage.getItem(KEY) : null;
  return SecureStore.getItemAsync(KEY);
}

async function writeFlag(value: string | null): Promise<void> {
  if (isWeb) {
    if (!hasWindow) return;
    if (value === null) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, value);
    return;
  }
  if (value === null) await SecureStore.deleteItemAsync(KEY);
  else await SecureStore.setItemAsync(KEY, value);
}

// Dibaca sekali saat aplikasi dibuka
export async function loadOnboarded(): Promise<void> {
  try {
    onboarded = (await readFlag()) === "1";
  } catch {
    onboarded = true; // kalau penyimpanan gagal dibaca, jangan menghalangi pengguna
  }
  emit();
}

// Tombol "Mulai Sekarang" / "Lewati"
export async function finishOnboarding(): Promise<void> {
  onboarded = true;
  emit();
  try {
    await writeFlag("1");
  } catch {
    // tetap lanjut walaupun gagal tersimpan
  }
}

// Link "Lihat pengenalan aplikasi" di halaman login (untuk demo)
export async function showOnboardingAgain(): Promise<void> {
  onboarded = false;
  emit();
  try {
    await writeFlag(null);
  } catch {
    // abaikan
  }
}

export function useOnboarded(): boolean | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => onboarded,
    () => onboarded,
  );
}
