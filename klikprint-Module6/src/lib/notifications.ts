import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";

export async function requestNotificationPermission() {
  const { status: existingStatus } =
    await Notifications.getPermissionsAsync();

  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } =
      await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  return finalStatus === "granted";
}

// Notifikasi percobaan dalam 2 detik
export async function scheduleTestNotification() {
  const allowed = await requestNotificationPermission();
  if (!allowed) throw new Error("Izin notifikasi belum diberikan.");

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Kliprint cepat ",
      body: "Ambil Pesanan sekarang",
      data: { route: "/notifications" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 2,
      repeats: false,
    },
  });
}

// Pengingat harian pukul 12.00
export async function scheduleDailyReminder() {
  const allowed = await requestNotificationPermission();
  if (!allowed) throw new Error("Izin notifikasi belum diberikan.");

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Pengingat KlikPrint",
      body: "Ada dokumen yang perlu dicetak? Gunakan layanan KlikPrint.",
      data: { route: "/notifications" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 7,
      minute: 0,
    },
  });
}

// Pengingat pesanan setelah 30 menit
export async function scheduleOrderReminder() {
  const allowed = await requestNotificationPermission();
  if (!allowed) throw new Error("Izin notifikasi belum diberikan.");

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Pengingat Pesanan KlikPrint",
      body: "Jangan lupa periksa perkembangan pesanan cetakmu.",
      data: { route: "/notifications" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 1 * 60,
      repeats: false,
    },
  });
}

// Mengambil Expo Push Token
export async function registerPushToken() {
  if (!Device.isDevice) {
    throw new Error("Push Token harus diambil melalui perangkat fisik.");
  }

  const allowed = await requestNotificationPermission();
  if (!allowed) throw new Error("Izin notifikasi belum diberikan.");

  const projectId =
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId;

  if (!projectId) {
    throw new Error(
      "Project ID EAS belum ditemukan. Periksa konfigurasi EAS."
    );
  }

  const token = await Notifications.getExpoPushTokenAsync({
    projectId,
  });

  return token.data;
}

// Membatalkan semua notifikasi terjadwal
export async function cancelScheduledNotifications() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
