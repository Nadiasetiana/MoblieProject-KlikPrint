import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Order, OrderStatus } from "../data/service";
import {
  checkIsAdmin,
  fetchOrders,
  insertOrder,
  subscribeOrders,
  updateOrderStatus,
  type NewOrderInput,
} from "../services/orderApi";
import { useAuth } from "./authcontext";
// MODUL 6: notifikasi lokal untuk pelanggan (kabar status dikirim oleh server Supabase)
import { loadPrefs } from "../services/notificationPrefs";
import {
  cancelRemindersForProcessedOrders,
  notifyOrderCreated,
  scheduleOrderReminder,
} from "../services/notifications";
import { touchStoredPushToken } from "../services/pushApi";
// FITUR STORAGE: file cetak diunggah ke Supabase Storage supaya admin bisa membukanya
import { uploadOrderFile } from "../services/storageApi";

// Data yang dibagikan ke semua layar (Home, Detail, Buat Pesanan)
type OrderContextType = {
  orders: Order[];
  loading: boolean;
  error: string;
  isAdmin: boolean; // true = tampilan admin
  refresh: () => Promise<void>;
  addOrder: (data: NewOrderInput) => Promise<string>; // mengembalikan id pesanan baru
  setStatus: (id: string, status: OrderStatus) => Promise<void>; // khusus admin
};

const OrderContext = createContext<OrderContextType | undefined>(undefined);

export function OrderProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  // useState: daftar pesanan dari Supabase
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  // Alamat file di HP ini (tidak disimpan di database), supaya pratinjau tetap tampil
  const localUris = useRef<Record<string, string>>({});

  const withLocalUri = (list: Order[]): Order[] =>
    list.map((o) =>
      o.attachment && localUris.current[o.id]
        ? {
            ...o,
            attachment: { ...o.attachment, uri: localUris.current[o.id] },
          }
        : o,
    );

  const refresh = useCallback(async () => {
    if (!user) return;
    setError("");
    try {
      const data = await fetchOrders();
      setOrders(withLocalUri(data));
      // MODUL 6: pengingat pesanan yang sudah diproses / selesai tidak perlu muncul lagi
      cancelRemindersForProcessedOrders(data).catch(() => {});
    } catch {
      setError(
        "Gagal memuat pesanan. Cek koneksi atau tabel orders di Supabase.",
      );
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  // useEffect: setiap kali akun berganti -> reset, cek admin, ambil pesanan, dengarkan perubahan
  useEffect(() => {
    setOrders([]);
    setIsAdmin(false);
    localUris.current = {};
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    checkIsAdmin(user.id).then(setIsAdmin);
    refresh();
    const unsubscribe = subscribeOrders(() => refresh()); // realtime
    return unsubscribe;
  }, [user?.id]);

  const addOrder = async (data: NewOrderInput) => {
    if (!user) throw new Error("Silakan masuk dulu.");
    // FITUR STORAGE 1. Unggah file dulu, lokasinya (path) ikut disimpan di baris pesanan
    let input = data;
    if (data.attachment?.uri) {
      const path = await uploadOrderFile(user.id, data.attachment);
      input = { ...data, attachment: { ...data.attachment, path } };
    }
    // 2. Simpan pesanan ke tabel orders
    const created = await insertOrder(input, {
      id: user.id,
      name: user.user_metadata?.full_name ?? user.email ?? "Pelanggan",
      email: user.email ?? "",
    });
    if (data.attachment?.uri)
      localUris.current[created.id] = data.attachment.uri;
    setOrders((previous) => [
      withLocalUri([created])[0],
      ...previous.filter((o) => o.id !== created.id),
    ]);

    // MODUL 6: notifikasi lokal sesuai Pengaturan + perbarui push token di Supabase
    const code = created.code ?? "Pesanan";
    loadPrefs()
      .then(async (prefs) => {
        if (prefs.orderCreated)
          await notifyOrderCreated(created.id, code, created.title);
        if (prefs.orderReminder)
          await scheduleOrderReminder(created.id, code, prefs.reminderMinutes);
        if (prefs.statusPush) await touchStoredPushToken(); // updated_at di push_tokens ikut berubah
      })
      .catch((err) => console.log("Notifikasi pesanan gagal:", err));
    return created.id;
  };

  const setStatus = async (id: string, status: OrderStatus) => {
    // Optimistic update: layar langsung berubah, dikembalikan kalau gagal
    const before = orders;
    setOrders((previous) =>
      previous.map((o) => (o.id === id ? { ...o, status } : o)),
    );
    try {
      await updateOrderStatus(id, status);
    } catch (err) {
      setOrders(before);
      throw err;
    }
    // MODUL 6: push ke HP pemesan dikirim otomatis oleh SERVER Supabase
    // (trigger "orders_push_notify" di supabase-push-server.sql), jadi tetap sampai
    // walaupun aplikasi pelanggan ditutup dan walaupun admin memakai versi web.
  };

  return (
    <OrderContext.Provider
      value={{ orders, loading, error, isAdmin, refresh, addOrder, setStatus }}
    >
      {children}
    </OrderContext.Provider>
  );
}

export function useOrders() {
  const context = useContext(OrderContext);
  if (!context) {
    throw new Error("useOrders harus digunakan di dalam OrderProvider");
  }
  return context;
}
