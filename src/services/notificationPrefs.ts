// =====================================================================
// MODUL 6: PENGATURAN NOTIFIKASI (disimpan di HP lewat SecureStore)
// Dipakai oleh layar Pengaturan, Pusat Notifikasi, dan saat membuat pesanan.
// =====================================================================
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export type NotificationPrefs = {
  statusPush: boolean; // kabar status pesanan dari toko (push dari server)
  orderCreated: boolean; // notifikasi lokal "Pesanan diterima" saat pesanan dibuat
  orderReminder: boolean; // pengingat lokal kalau pesanan belum diproses toko
  reminderMinutes: number; // berapa menit setelah pesanan dibuat pengingat muncul
  dailyEnabled: boolean; // pengingat harian aktif?
  dailyHour: number; // jam pengingat harian (0-23)
  dailyMinute: number; // menit pengingat harian (0-59)
};

export const DEFAULT_PREFS: NotificationPrefs = {
  statusPush: true,
  orderCreated: true,
  orderReminder: true,
  reminderMinutes: 30,
  dailyEnabled: false,
  dailyHour: 9,
  dailyMinute: 0,
};

const PREFS_KEY = "kp_notification_prefs";
const canStore = Platform.OS !== "web"; // SecureStore tidak ada di versi web

// Cadangan di memori (dipakai di web, dan supaya tidak membaca SecureStore berulang-ulang)
let cache: NotificationPrefs | null = null;

export async function loadPrefs(): Promise<NotificationPrefs> {
  if (cache) return cache;
  if (!canStore) {
    cache = { ...DEFAULT_PREFS };
    return cache;
  }
  try {
    const raw = await SecureStore.getItemAsync(PREFS_KEY);
    // Gabungkan dengan nilai bawaan, supaya pengaturan baru tetap punya nilai awal
    cache = raw
      ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<NotificationPrefs>) }
      : { ...DEFAULT_PREFS };
  } catch {
    cache = { ...DEFAULT_PREFS };
  }
  return cache;
}

// Ubah sebagian pengaturan saja, contoh: savePrefs({ dailyEnabled: true })
export async function savePrefs(
  patch: Partial<NotificationPrefs>,
): Promise<NotificationPrefs> {
  const next = { ...(await loadPrefs()), ...patch };
  cache = next;
  if (canStore) await SecureStore.setItemAsync(PREFS_KEY, JSON.stringify(next));
  return next;
}

// "9", "5" -> "09.05"
export const formatTime = (hour: number, minute: number): string =>
  `${String(hour).padStart(2, "0")}.${String(minute).padStart(2, "0")}`;
