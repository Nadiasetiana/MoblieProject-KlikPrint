// =====================================================================
// MODUL 6: PUSH NOTIFICATION (expo-notifications)
// Semua urusan notifikasi KlikPrint dikumpulkan di file ini:
//   1. Handler latar depan (banner tetap muncul saat aplikasi terbuka)
//   2. Izin notifikasi + saluran Android
//   3. Notifikasi LOKAL  : pesanan dibuat, pengingat pesanan, pengingat harian
//   4. Notifikasi PUSH   : ambil ExponentPushToken & kirim lewat Expo Push API
// =====================================================================
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Alert, Linking, Platform } from "react-native";

// Notifikasi tidak didukung di versi web -> semua fungsi di sini langsung berhenti
export const notificationsSupported = Platform.OS !== "web";

// Saluran Android untuk semua kabar pesanan (wajib sejak Android 8.0)
export const ORDER_CHANNEL_ID = "pesanan";

// Lama pengingat "pesanan belum diproses" (detik). 30 menit.
export const ORDER_REMINDER_SECONDS = 30 * 60;

// Muatan data yang dibawa notifikasi (dibaca saat notifikasi diketuk)
export type NotificationData = {
  screen?: string; // layar tujuan, contoh "/orders/[id]" atau "/delivery"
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
export async function ensureNotificationPermission(
  options: { showAlert?: boolean } = {},
): Promise<boolean> {
  if (!notificationsSupported) return false;
  const { showAlert = true } = options;

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;

  if (current.canAskAgain) {
    const asked = await Notifications.requestPermissionsAsync();
    if (asked.granted) return true;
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

  // 2. Saluran Android
  await setupAndroidChannel();

  // 3. Izin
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
    return {
      token: null,
      error: err instanceof Error ? err.message : "Gagal mengambil push token.",
    };
  }
}

// ---------------------------------------------------------------------
// 3. NOTIFIKASI LOKAL
// ---------------------------------------------------------------------

// Konten notifikasi yang mengarah ke detail pesanan
const orderData = (orderId: string): NotificationData => ({
  screen: "/orders/[id]",
  orderId,
});

// a) Instan: "pesanan diterima" (trigger null = langsung muncul)
export async function notifyOrderCreated(
  orderId: string,
  code: string,
  title: string,
): Promise<void> {
  if (!notificationsSupported) return;
  if (!(await ensureNotificationPermission({ showAlert: false }))) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Pesanan diterima 🖨️",
      body: `${code} · ${title} masuk antrean toko.`,
      data: orderData(orderId),
      sound: "default",
    },
    trigger: null,
  });
}

// b) Pengingat pesanan (CODELAB 2 di aplikasi nyata)
//    Dijadwalkan saat pesanan dibuat, DIBATALKAN pakai notificationId-nya
//    begitu status pesanan berubah dari "menunggu" (toko sudah memproses).
const REMINDERS_KEY = "kp_order_reminders"; // { [orderId]: notificationId }

async function readReminders(): Promise<Record<string, string>> {
  try {
    const raw = await SecureStore.getItemAsync(REMINDERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

async function writeReminders(map: Record<string, string>): Promise<void> {
  await SecureStore.setItemAsync(REMINDERS_KEY, JSON.stringify(map));
}

export async function scheduleOrderReminder(
  orderId: string,
  code: string,
  seconds: number = ORDER_REMINDER_SECONDS,
): Promise<string | null> {
  if (!notificationsSupported) return null;
  if (!(await ensureNotificationPermission({ showAlert: false }))) return null;

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: "Pesananmu masih menunggu ⏳",
      body: `${code} belum diproses toko. Ketuk untuk cek statusnya.`,
      data: orderData(orderId),
      sound: "default",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      repeats: false,
      channelId: ORDER_CHANNEL_ID,
    },
  });

  // Simpan "nomor resi" notifikasi supaya bisa dibatalkan nanti
  const map = await readReminders();
  map[orderId] = notificationId;
  await writeReminders(map);
  return notificationId;
}

// Batalkan pengingat SATU pesanan saja (bukan semua notifikasi)
export async function cancelOrderReminder(orderId: string): Promise<boolean> {
  if (!notificationsSupported) return false;
  const map = await readReminders();
  const notificationId = map[orderId];
  if (!notificationId) return false;
  await Notifications.cancelScheduledNotificationAsync(notificationId);
  delete map[orderId];
  await writeReminders(map);
  return true;
}

// Dipanggil setiap daftar pesanan berubah: pesanan yang sudah tidak "menunggu"
// tidak perlu diingatkan lagi.
export async function cancelRemindersForProcessedOrders(
  orders: { id: string; status: string }[],
): Promise<void> {
  if (!notificationsSupported) return;
  const map = await readReminders();
  const ids = Object.keys(map);
  if (ids.length === 0) return;
  for (const id of ids) {
    const order = orders.find((o) => o.id === id);
    if (order && order.status !== "menunggu") await cancelOrderReminder(id);
  }
}

export async function getActiveOrderReminders(): Promise<string[]> {
  return Object.keys(await readReminders());
}

// c) Pengingat harian (CODELAB 1 di aplikasi nyata): trigger DAILY jam tertentu
const DAILY_KEY = "kp_daily_reminder";

export async function scheduleDailyReminder(
  hour = 9,
  minute = 0,
): Promise<string | null> {
  if (!notificationsSupported) return null;
  if (!(await ensureNotificationPermission())) return null;
  await cancelDailyReminder(); // jangan sampai dobel
  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: "KlikPrint buka hari ini ☀️",
      body: "Ada tugas atau dokumen yang perlu dicetak? Pesan dari HP, tinggal ambil.",
      data: { screen: "/orders/new" } satisfies NotificationData,
      sound: "default",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: ORDER_CHANNEL_ID,
    },
  });
  await SecureStore.setItemAsync(DAILY_KEY, notificationId);
  return notificationId;
}

export async function cancelDailyReminder(): Promise<void> {
  if (!notificationsSupported) return;
  const notificationId = await SecureStore.getItemAsync(DAILY_KEY);
  if (!notificationId) return;
  await Notifications.cancelScheduledNotificationAsync(notificationId);
  await SecureStore.deleteItemAsync(DAILY_KEY);
}

export async function getDailyReminderId(): Promise<string | null> {
  if (!notificationsSupported) return null;
  return SecureStore.getItemAsync(DAILY_KEY);
}

// d) Tes cepat untuk demo: notifikasi lokal beberapa detik lagi dengan muatan bebas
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
  if (!notificationsSupported) return 0;
  return (await Notifications.getAllScheduledNotificationsAsync()).length;
}

// ---------------------------------------------------------------------
// 4b. KIRIM PUSH LEWAT EXPO PUSH API (HTTP POST, materi 3.5)
// Di aplikasi nyata ini dikerjakan server/backend. Untuk tugas ini admin
// mengirimnya langsung dari aplikasi setelah mengubah status pesanan.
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
