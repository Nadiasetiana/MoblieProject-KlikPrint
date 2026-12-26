// =====================================================================
// FITUR KUNCI SIDIK JARI / FACE ID
// - Pilihan "aktif/tidak" disimpan di HP (SecureStore)
// - authenticateAsync() memunculkan dialog sidik jari / Face ID bawaan HP
// - Tidak tersedia di web (selalu dianggap mati)
// =====================================================================
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

const KEY = "kp_app_lock";
const isWeb = Platform.OS === "web";

// ---------- penyimpanan status kunci (dibagi ke semua layar) ----------
let enabled: boolean | null = isWeb ? false : null; // null = belum dibaca
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export async function loadAppLock(): Promise<boolean> {
  if (isWeb) return false;
  try {
    enabled = (await SecureStore.getItemAsync(KEY)) === "1";
  } catch {
    enabled = false;
  }
  emit();
  return enabled;
}

export function useAppLockEnabled(): boolean | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => enabled,
    () => enabled,
  );
}

// ---------- cek kemampuan HP ----------
export type BiometricSupport = { ok: boolean; label: string; reason?: string };

export async function getBiometricSupport(): Promise<BiometricSupport> {
  if (isWeb)
    return { ok: false, label: "Sidik jari", reason: "Tidak tersedia di web" };
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  if (!hasHardware)
    return {
      ok: false,
      label: "Sidik jari",
      reason: "HP tidak punya sensor biometrik",
    };

  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  const face = types.includes(
    LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION,
  );
  const label =
    face && Platform.OS === "ios"
      ? "Face ID"
      : face
        ? "Wajah / sidik jari"
        : "Sidik jari";

  const enrolled = await LocalAuthentication.isEnrolledAsync();
  if (!enrolled)
    return {
      ok: false,
      label,
      reason: `${label} belum didaftarkan di pengaturan HP`,
    };
  return { ok: true, label };
}

// ---------- minta verifikasi ----------
export async function authenticate(
  prompt = "Buka KlikPrint",
): Promise<boolean> {
  if (isWeb) return true;
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: prompt,
    cancelLabel: "Batal",
    fallbackLabel: "Pakai PIN HP",
    disableDeviceFallback: false, // boleh pakai PIN/pola HP kalau sidik jari gagal
  });
  return result.success;
}

// ---------- ubah pengaturan (wajib verifikasi dulu) ----------
export async function setAppLock(value: boolean): Promise<string> {
  if (isWeb) return "Kunci aplikasi tidak tersedia di web.";
  if (value) {
    const support = await getBiometricSupport();
    if (!support.ok) return support.reason ?? "Biometrik tidak tersedia.";
  }
  const ok = await authenticate(
    value ? "Aktifkan kunci aplikasi" : "Matikan kunci aplikasi",
  );
  if (!ok) return "Verifikasi dibatalkan.";
  if (value) await SecureStore.setItemAsync(KEY, "1");
  else await SecureStore.deleteItemAsync(KEY);
  enabled = value;
  emit();
  return "";
}
