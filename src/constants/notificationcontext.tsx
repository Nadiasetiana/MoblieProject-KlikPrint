// =====================================================================
// MODUL 6: PENERIMA NOTIFIKASI & PERUTEAN DALAM APLIKASI
// - Setelah login: daftarkan ExponentPushToken HP ini ke Supabase
// - Foreground  : addNotificationReceivedListener (simpan + refresh pesanan)
// - Background  : addNotificationResponseReceivedListener (notifikasi diketuk)
// - Cold start  : getLastNotificationResponseAsync (aplikasi dibuka dari notifikasi)
// Semua ketukan diarahkan oleh routeFromNotification() ke layar yang sesuai.
// =====================================================================
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from "react";
import {
    notificationsSupported,
    registerForPushNotificationsAsync,
    type NotificationData,
} from "../services/notifications";
import { savePushToken } from "../services/pushApi";
import { useAuth } from "./authcontext";
import { useOrders } from "./ordercontext";

export const PUSH_TOKEN_KEY = "kp_push_token";

type Router = ReturnType<typeof useRouter>;

// Layar tanpa parameter yang boleh dituju lewat notifikasi
const STATIC_SCREENS = [
  "/",
  "/delivery",
  "/theme",
  "/notifications",
  "/orders/new",
] as const;
type StaticScreen = (typeof STATIC_SCREENS)[number];

// ---------------------------------------------------------------------
// ROUTER NOTIFIKASI: payload -> layar
//   { screen: "/orders/[id]", orderId: "uuid" } -> detail pesanan
//   { screen: "/orders/<uuid>" }                -> detail pesanan juga
//   { orderId: "uuid" } (tanpa screen)          -> detail pesanan
//   { screen: "/delivery" }                     -> layar statis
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
  register: () => Promise<void>;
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
  // showAlert=false dipakai otomatis setelah login, true saat tombol ditekan
  const registerDevice = useCallback(async (showAlert: boolean) => {
    setRegistering(true);
    setTokenError(null);
    setTokenSaved(false);
    const result = await registerForPushNotificationsAsync({ showAlert });
    setExpoPushToken(result.token);
    setTokenError(result.error);
    if (result.token) {
      try {
        await savePushToken(result.token); // simpan ke Supabase
        await SecureStore.setItemAsync(PUSH_TOKEN_KEY, result.token); // dipakai saat logout
        setTokenSaved(true);
      } catch {
        setTokenError(
          "Token didapat, tapi gagal disimpan ke Supabase. Sudah jalankan supabase-push.sql?",
        );
      }
    }
    setRegistering(false);
  }, []);

  const register = useCallback(() => registerDevice(true), [registerDevice]);

  // Setelah login (atau ganti akun): daftarkan token otomatis
  useEffect(() => {
    if (!session?.user?.id || !notificationsSupported) {
      setTokenSaved(false);
      return;
    }
    registerDevice(false);
  }, [session?.user?.id, registerDevice]);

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
        register,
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
