// =====================================================================
// MODUL 6: PENERIMA NOTIFIKASI & PERUTEAN DALAM APLIKASI
// - Setelah login: daftarkan ExponentPushToken HP ini ke Supabase
//   (kecuali "Kabar status pesanan" dimatikan di Pengaturan)
// - Foreground  : addNotificationReceivedListener (simpan + refresh pesanan)
// - Background  : addNotificationResponseReceivedListener (notifikasi diketuk)
// - Cold start  : getLastNotificationResponseAsync (aplikasi dibuka dari notifikasi)
// Semua ketukan diarahkan oleh routeFromNotification() ke layar yang sesuai.
// =====================================================================
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { loadPrefs, savePrefs } from "../services/notificationPrefs";
import {
  notificationsSupported,
  registerForPushNotificationsAsync,
  type NotificationData,
} from "../services/notifications";
import { removePushToken, savePushToken } from "../services/pushApi";
import { useAuth } from "./authcontext";
import { useOrders } from "./ordercontext";

type Router = ReturnType<typeof useRouter>;

// Layar tanpa parameter yang boleh dituju lewat notifikasi
const STATIC_SCREENS = [
  "/",
  "/delivery",
  "/theme",
  "/notifications",
  "/settings",
  "/orders/new",
] as const;
type StaticScreen = (typeof STATIC_SCREENS)[number];

// ---------------------------------------------------------------------
// ROUTER NOTIFIKASI: payload -> layar
//   { screen: "/orders/[id]", orderId: "uuid" } -> detail pesanan
//   { screen: "/orders/<uuid>" }                -> detail pesanan juga
//   { orderId: "uuid" } (tanpa screen)          -> detail pesanan
//   { screen: "/settings" }                     -> layar statis
//   payload kosong / tidak dikenal              -> kembali ke Beranda
// ---------------------------------------------------------------------
export function routeFromNotification(
  data: NotificationData | undefined | null,
  router: Router,
): void {
  const screen =
    typeof data?.screen === "string" ? data.screen.trim() : undefined;
  let orderId =
    typeof data?.orderId === "string" ? data.orderId.trim() : undefined;

  // "/orders/3f9a2c1e-...." -> ambil id dari path
  const match = screen?.match(/^\/orders\/([0-9a-fA-F-]{36})$/);
  if (match) orderId = match[1];

  if (screen === "/orders/[id]" || match || (!screen && orderId)) {
    if (orderId) {
      router.push({ pathname: "/orders/[id]", params: { id: orderId } });
    } else {
      router.replace("/"); // tujuan detail tapi id tidak ada -> Beranda
    }
    return;
  }

  if (screen && (STATIC_SCREENS as readonly string[]).includes(screen)) {
    router.push(screen as StaticScreen);
    return;
  }

  router.replace("/"); // tujuan tidak ditentukan / tidak dikenal
}

type ReceivedNotification = {
  title: string | null;
  body: string | null;
  data: NotificationData;
  receivedAt: string;
  via: "foreground" | "ketuk" | "cold start";
};

type NotificationContextType = {
  expoPushToken: string | null;
  tokenError: string | null;
  registering: boolean;
  tokenSaved: boolean;
  statusPushEnabled: boolean;
  register: () => Promise<void>;
  setStatusPushEnabled: (enabled: boolean) => Promise<void>;
  lastNotification: ReceivedNotification | null;
};

const NotificationContext = createContext<NotificationContextType | undefined>(
  undefined,
);

const toReceived = (
  notification: Notifications.Notification,
  via: ReceivedNotification["via"],
): ReceivedNotification => ({
  title: notification.request.content.title,
  body: notification.request.content.body,
  data: (notification.request.content.data ?? {}) as NotificationData,
  receivedAt: new Date().toISOString(),
  via,
});

export function NotificationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { session, isLoading } = useAuth();
  const { refresh } = useOrders();

  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);
  const [tokenSaved, setTokenSaved] = useState(false);
  const [statusPushEnabled, setStatusPushState] = useState(true);
  const [lastNotification, setLastNotification] =
    useState<ReceivedNotification | null>(null);

  // Ketukan yang datang sebelum login selesai disimpan dulu di sini
  const pendingData = useRef<NotificationData | null>(null);
  // Cegah satu notifikasi diproses dua kali (cold start + listener)
  const handledIds = useRef<Set<string>>(new Set());
  const ready = !!session && !isLoading;
  const readyRef = useRef(ready);
  readyRef.current = ready;

  // Simpan referensi fungsi terbaru supaya listener tidak perlu didaftarkan ulang
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  const handleResponse = useCallback(
    (
      response: Notifications.NotificationResponse,
      via: ReceivedNotification["via"],
    ) => {
      const id = response.notification.request.identifier;
      if (handledIds.current.has(id)) return;
      handledIds.current.add(id);

      const received = toReceived(response.notification, via);
      setLastNotification(received);

      if (readyRef.current) {
        routeFromNotification(received.data, router);
      } else {
        pendingData.current = received.data; // tunggu login / sesi selesai dibaca
      }
    },
    [router],
  );

  // ---------- Daftarkan token push ----------
  // showAlert=false dipakai otomatis (login / aplikasi dibuka lagi), true saat tombol ditekan
  const registerDevice = useCallback(async (showAlert: boolean) => {
    setRegistering(true);
    setTokenError(null);
    const result = await registerForPushNotificationsAsync({ showAlert });
    setExpoPushToken(result.token);
    setTokenError(result.error);
    if (result.token) {
      try {
        await savePushToken(result.token); // simpan ke Supabase (updated_at diperbarui)
        setTokenSaved(true);
      } catch {
        setTokenSaved(false);
        setTokenError(
          "Token didapat, tapi gagal disimpan ke Supabase. Sudah jalankan supabase-push.sql?",
        );
      }
    } else {
      setTokenSaved(false);
    }
    setRegistering(false);
  }, []);

  const register = useCallback(() => registerDevice(true), [registerDevice]);

  // Saklar "Kabar status pesanan" di Pengaturan
  const setStatusPushEnabled = useCallback(
    async (enabled: boolean) => {
      await savePrefs({ statusPush: enabled });
      setStatusPushState(enabled);
      if (enabled) {
        await registerDevice(true); // token disimpan lagi -> server boleh mengirim push
      } else {
        await removePushToken(); // token dihapus dari Supabase -> server berhenti mengirim
        setTokenSaved(false);
        setTokenError("Kabar status pesanan dimatikan di Pengaturan.");
      }
    },
    [registerDevice],
  );

  // Setelah login (atau ganti akun): daftarkan token otomatis kalau diizinkan di Pengaturan
  useEffect(() => {
    if (!session?.user?.id || !notificationsSupported) {
      setTokenSaved(false);
      return;
    }
    loadPrefs().then((prefs) => {
      setStatusPushState(prefs.statusPush);
      if (prefs.statusPush) registerDevice(false);
      else setTokenError("Kabar status pesanan dimatikan di Pengaturan.");
    });
  }, [session?.user?.id, registerDevice]);

  // Aplikasi dibuka lagi dari latar belakang -> perbarui token & ambil ulang pesanan
  useEffect(() => {
    if (!notificationsSupported) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active" || !readyRef.current) return;
      refreshRef.current().catch(() => {});
      loadPrefs().then((prefs) => {
        if (prefs.statusPush) registerDevice(false);
      });
    });
    return () => sub.remove();
  }, [registerDevice]);

  // ---------- Listener notifikasi ----------
  useEffect(() => {
    if (!notificationsSupported) return;

    // 1. COLD START: aplikasi dibuka dengan mengetuk notifikasi
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        handleResponse(response, "cold start");
        Notifications.clearLastNotificationResponse(); // jangan diproses lagi saat reload
      }
    });

    // 2. FOREGROUND: notifikasi tiba saat aplikasi sedang dibuka
    const receivedSub = Notifications.addNotificationReceivedListener(
      (notification) => {
        setLastNotification(toReceived(notification, "foreground"));
        // Kabar status pesanan masuk -> ambil ulang daftar pesanan
        if (
          (notification.request.content.data as NotificationData | undefined)
            ?.orderId
        ) {
          refreshRef.current().catch(() => {});
        }
      },
    );

    // 3. BACKGROUND: notifikasi di baki sistem diketuk
    const responseSub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        handleResponse(response, "ketuk");
      },
    );

    // 4. Bersihkan langganan agar tidak ada listener "zombie"
    return () => {
      receivedSub.remove();
      responseSub.remove();
    };
  }, [handleResponse]);

  // Ketukan yang tertunda dijalankan setelah sesi siap & route guard selesai
  useEffect(() => {
    if (!ready || !pendingData.current) return;
    const data = pendingData.current;
    pendingData.current = null;
    const timer = setTimeout(() => routeFromNotification(data, router), 300);
    return () => clearTimeout(timer);
  }, [ready, router]);

  return (
    <NotificationContext.Provider
      value={{
        expoPushToken,
        tokenError,
        registering,
        tokenSaved,
        statusPushEnabled,
        register,
        setStatusPushEnabled,
        lastNotification,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error(
      "useNotifications harus digunakan di dalam NotificationProvider",
    );
  }
  return context;
}
