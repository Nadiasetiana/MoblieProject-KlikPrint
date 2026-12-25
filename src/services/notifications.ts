// =====================================================================
// MODUL 6: PUSH NOTIFICATION (expo-notifications)
// Semua urusan notifikasi KlikPrint dikumpulkan di file ini:
//   1. Handler latar depan (banner tetap muncul saat aplikasi terbuka)
//   2. Izin notifikasi + saluran Android
//   3. Notifikasi LOKAL  : pesanan dibuat, pengingat pesanan, pengingat ambil,
//                          pengingat harian
//   4. Notifikasi PUSH   : ambil ExponentPushToken & kirim lewat Expo Push API
//
// Setiap notifikasi terjadwal memakai IDENTIFIER TETAP (misal "kp-pickup-<id>"),
// jadi menjadwalkan ulang otomatis MENGGANTI yang lama dan tidak pernah dobel.
// =====================================================================
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Alert, Linking, Platform } from "react-native";

// Notifikasi tidak didukung di versi web -> semua fungsi di sini langsung berhenti
export const notificationsSupported = Platform.OS !== "web";

// Saluran Android untuk semua kabar pesanan (wajib sejak Android 8.0)
export const ORDER_CHANNEL_ID = "pesanan";

// Identifier tetap untuk setiap jenis notifikasi terjadwal
const DAILY_ID = "kp-daily-reminder";
const reminderId = (orderId: string) => `kp-reminder-${orderId}`; // pesanan belum diproses
const pickupId = (orderId: string) => `kp-pickup-${orderId}`; // pengingat ambil pesanan

// Muatan data yang dibawa notifikasi (dibaca saat notifikasi diketuk)
export type NotificationData = {
  screen?: string; // layar tujuan, contoh "/orders/[id]" atau "/settings"
  orderId?: string; // id pesanan di Supabase
  [key: string]: unknown;
};

// ---------------------------------------------------------------------
// 1. HANDLER LATAR DEPAN
// Tanpa ini iOS & Android membisukan banner saat aplikasi sedang dibuka.
// Dipanggil di tingkat modul (di luar komponen), cukup sekali.
// ---------------------------------------------------------------------
if (notificationsSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

// ---------------------------------------------------------------------
// 2a. SALURAN ANDROID
// ---------------------------------------------------------------------
export async function setupAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(ORDER_CHANNEL_ID, {
    name: "Status Pesanan",
    importance: Notifications.AndroidImportance.MAX, // muncul sebagai heads-up banner
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#14213D",
  });
}

// ---------------------------------------------------------------------
// 2b. IZIN NOTIFIKASI
// getPermissionsAsync -> kalau belum, requestPermissionsAsync.
// Kalau sudah ditolak permanen (iOS tidak bisa tanya lagi), arahkan ke Pengaturan.
// ---------------------------------------------------------------------
export type PermissionState =
  | "granted"
  | "undetermined"
  | "blocked"
  | "unsupported";

export async function getPermissionState(): Promise<PermissionState> {
  if (!notificationsSupported) return "unsupported";
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return "granted";
  return current.canAskAgain ? "undetermined" : "blocked";
}

export async function ensureNotificationPermission(
  options: { showAlert?: boolean } = {},
): Promise<boolean> {
  if (!notificationsSupported) return false;
  const { showAlert = true } = options;

  let granted = (await Notifications.getPermissionsAsync()).granted;
  if (!granted) {
    const current = await Notifications.getPermissionsAsync();
    if (current.canAskAgain)
      granted = (await Notifications.requestPermissionsAsync()).granted;
  }

  if (granted) {
    await setupAndroidChannel(); // saluran harus ada sebelum notifikasi lokal dijadwalkan
    return true;
  }

  if (showAlert) {
    Alert.alert(
      "Notifikasi diblokir",
      "Aktifkan notifikasi untuk Expo Go / KlikPrint di Pengaturan HP agar kabar pesanan bisa muncul.",
      [
        { text: "Nanti", style: "cancel" },
        { text: "Buka Pengaturan", onPress: () => Linking.openSettings() },
      ],
    );
  }
  return false;
}

// ---------------------------------------------------------------------
// 4a. AMBIL EXPONENTPUSHTOKEN (alamat HP ini untuk server push)
// Urutan sesuai modul: perangkat fisik -> saluran Android -> izin -> token
// ---------------------------------------------------------------------
export type PushRegistration = { token: string | null; error: string | null };

export async function registerForPushNotificationsAsync(
  options: { showAlert?: boolean } = {},
): Promise<PushRegistration> {
  if (!notificationsSupported)
    return {
      token: null,
      error: "Notifikasi push tidak tersedia di versi web.",
    };

  // 1. Emulator/simulator tidak punya token push
  if (!Device.isDevice)
    return { token: null, error: "Push token hanya bisa didapat di HP fisik." };

  // 2 & 3. Izin (sekaligus membuat saluran Android)
  const granted = await ensureNotificationPermission(options);
  if (!granted)
    return { token: null, error: "Izin notifikasi belum diberikan." };

  // 4. Token (butuh projectId dari app.json -> extra.eas.projectId)
  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ??
    Constants?.easConfig?.projectId;
  if (!projectId) {
    return {
      token: null,
      error: "projectId belum ada. Jalankan: npx eas-cli init",
    };
  }
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { token: data, error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    // APK Android butuh Firebase (google-services.json) untuk push dari server.
    // Tanpa itu, notifikasi lokal (konfirmasi & pengingat) tetap berjalan.
    if (Platform.OS === "android" && /firebase|fcm/i.test(message)) {
      return {
        token: null,
        error:
          "Push dari server belum aktif di APK Android (Firebase belum dipasang). Notifikasi lokal tetap jalan.",
      };
    }
    return { token: null, error: message || "Gagal mengambil push token." };
  }
}

// ---------------------------------------------------------------------
// 3. NOTIFIKASI LOKAL
// ---------------------------------------------------------------------

// Muatan yang mengarah ke detail pesanan
const orderData = (
  orderId: string,
  extra: Record<string, unknown> = {},
): NotificationData => ({
  screen: "/orders/[id]",
  orderId,
  ...extra,
});

// Semua notifikasi yang sedang terjadwal di HP ini
async function getScheduled(): Promise<Notifications.NotificationRequest[]> {
  if (!notificationsSupported) return [];
  return Notifications.getAllScheduledNotificationsAsync();
}

// Batalkan satu jadwal berdasarkan identifier-nya (diam saja kalau sudah tidak ada)
async function cancelById(identifier: string): Promise<boolean> {
  const exists = (await getScheduled()).some(
    (n) => n.identifier === identifier,
  );
  if (!exists) return false;
  await Notifications.cancelScheduledNotificationAsync(identifier);
  return true;
}

// a) Instan: "pesanan diterima" (trigger null = langsung muncul)
export async function notifyOrderCreated(
  orderId: string,
  code: string,
  title: string,
): Promise<void> {
  if (!notificationsSupported) return;
  if (!(await ensureNotificationPermission({ showAlert: false }))) return;
  await Notifications.scheduleNotificationAsync({
    identifier: `kp-created-${orderId}`,
    content: {
      title: "Pesanan diterima 🖨️",
      body: `${code} · ${title} masuk antrean toko.`,
      data: orderData(orderId),
      sound: "default",
    },
    trigger: null,
  });
}

// b) Pengingat "pesanan belum diproses" (konsep CODELAB 2)
//    Dijadwalkan saat pesanan dibuat, DIBATALKAN begitu toko memproses pesanan.
export async function scheduleOrderReminder(
  orderId: string,
  code: string,
  minutes: number,
): Promise<string | null> {
  if (!notificationsSupported) return null;
  if (!(await ensureNotificationPermission({ showAlert: false }))) return null;
  return Notifications.scheduleNotificationAsync({
    identifier: reminderId(orderId), // identifier tetap -> tidak dobel
    content: {
      title: "Pesananmu masih menunggu ⏳",
      body: `${code} belum diproses toko. Ketuk untuk cek statusnya.`,
      data: orderData(orderId),
      sound: "default",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(60, Math.round(minutes * 60)),
      repeats: false,
      channelId: ORDER_CHANNEL_ID,
    },
  });
}

export async function cancelOrderReminder(orderId: string): Promise<boolean> {
  if (!notificationsSupported) return false;
  return cancelById(reminderId(orderId));
}

// id pesanan yang masih punya pengingat "belum diproses"
export async function getActiveOrderReminders(): Promise<string[]> {
  return (await getScheduled())
    .filter((n) => n.identifier.startsWith("kp-reminder-"))
    .map((n) => n.identifier.replace("kp-reminder-", ""));
}

// c) PENGINGAT AMBIL PESANAN: pelanggan memilih sendiri tanggal & jamnya
export async function schedulePickupReminder(
  orderId: string,
  code: string,
  at: Date,
): Promise<string | null> {
  if (!notificationsSupported) return null;
  if (at.getTime() <= Date.now())
    throw new Error("Pilih waktu yang belum lewat.");
  if (!(await ensureNotificationPermission())) return null;
  await cancelById(pickupId(orderId)); // ganti jadwal lama kalau ada
  return Notifications.scheduleNotificationAsync({
    identifier: pickupId(orderId),
    content: {
      title: "Waktunya ambil cetakanmu 🧾",
      body: `Jangan lupa ambil ${code} di Toko KlikPrint. Tunjukkan kodenya ke kasir.`,
      data: orderData(orderId, { pickupAt: at.toISOString() }),
      sound: "default",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: at,
      channelId: ORDER_CHANNEL_ID,
    },
  });
}

export async function cancelPickupReminder(orderId: string): Promise<boolean> {
  if (!notificationsSupported) return false;
  return cancelById(pickupId(orderId));
}

// Waktu pengingat ambil yang sedang aktif untuk satu pesanan (null = tidak ada)
export async function getPickupReminder(orderId: string): Promise<Date | null> {
  const found = (await getScheduled()).find(
    (n) => n.identifier === pickupId(orderId),
  );
  const iso = (found?.content.data as NotificationData | undefined)?.pickupAt;
  return typeof iso === "string" ? new Date(iso) : null;
}

// Dipanggil setiap daftar pesanan berubah:
// - pesanan yang sudah tidak "menunggu"  -> pengingat "belum diproses" dibatalkan
// - pesanan selesai / dibatalkan          -> pengingat ambil juga dibatalkan
export async function cancelRemindersForProcessedOrders(
  orders: { id: string; status: string }[],
): Promise<void> {
  if (!notificationsSupported) return;
  const scheduled = await getScheduled();
  for (const order of orders) {
    if (
      order.status !== "menunggu" &&
      scheduled.some((n) => n.identifier === reminderId(order.id))
    ) {
      await Notifications.cancelScheduledNotificationAsync(
        reminderId(order.id),
      );
    }
    if (
      (order.status === "selesai" || order.status === "dibatalkan") &&
      scheduled.some((n) => n.identifier === pickupId(order.id))
    ) {
      await Notifications.cancelScheduledNotificationAsync(pickupId(order.id));
    }
  }
}

// d) PENGINGAT HARIAN (konsep CODELAB 1): jam dipilih sendiri di Pengaturan
export async function scheduleDailyReminder(
  hour: number,
  minute: number,
): Promise<string | null> {
  if (!notificationsSupported) return null;
  if (!(await ensureNotificationPermission())) return null;
  await cancelById(DAILY_ID); // jangan sampai dobel
  return Notifications.scheduleNotificationAsync({
    identifier: DAILY_ID,
    content: {
      title: "Pengingat KlikPrint ☀️",
      body: "Ada cetakan yang perlu diambil atau dokumen yang mau dicetak hari ini?",
      data: { screen: "/" } satisfies NotificationData,
      sound: "default",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: ORDER_CHANNEL_ID,
    },
  });
}

export async function cancelDailyReminder(): Promise<void> {
  if (!notificationsSupported) return;
  await cancelById(DAILY_ID);
}

export async function isDailyReminderScheduled(): Promise<boolean> {
  return (await getScheduled()).some((n) => n.identifier === DAILY_ID);
}

// e) Tes cepat untuk demo: notifikasi lokal beberapa detik lagi dengan muatan bebas
export async function scheduleTestNotification(
  seconds: number,
  content: { title: string; body: string; data?: NotificationData },
): Promise<string | null> {
  if (!notificationsSupported) return null;
  if (!(await ensureNotificationPermission())) return null;
  return Notifications.scheduleNotificationAsync({
    content: { ...content, sound: "default" },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: ORDER_CHANNEL_ID,
    },
  });
}

export async function getScheduledCount(): Promise<number> {
  return (await getScheduled()).length;
}

// ---------------------------------------------------------------------
// 4b. KIRIM PUSH LEWAT EXPO PUSH API (HTTP POST, materi 3.5)
// Kabar status pesanan dikirim oleh SERVER (trigger Supabase, lihat
// supabase-push-server.sql). Fungsi ini hanya dipakai tombol uji coba.
// ---------------------------------------------------------------------
export type PushMessage = {
  title: string;
  body: string;
  data?: NotificationData;
};

export async function sendExpoPush(
  tokens: string[],
  message: PushMessage,
): Promise<number> {
  const valid = tokens.filter(
    (t) => t.startsWith("ExponentPushToken[") || t.startsWith("ExpoPushToken["),
  );
  if (valid.length === 0) return 0;

  const response = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(
      valid.map((to) => ({
        to,
        title: message.title,
        body: message.body,
        data: message.data ?? {},
        sound: "default",
        priority: "high",
        channelId: ORDER_CHANNEL_ID,
      })),
    ),
  });
  if (!response.ok)
    throw new Error(`Expo Push API menolak (${response.status}).`);

  // Setiap pesan mendapat "tiket": status "ok" atau "error" + alasannya
  const result = (await response.json()) as {
    data?: { status: string; message?: string }[];
  };
  const tickets = result.data ?? [];
  const failed = tickets.filter((t) => t.status === "error");
  if (failed.length === tickets.length && failed.length > 0) {
    throw new Error(failed[0].message ?? "Push gagal dikirim.");
  }
  return tickets.length - failed.length;
}
