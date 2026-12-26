// =====================================================================
// FITUR: PENGATURAN TOKO (tabel "shop_settings")
// - Kecepatan cetak -> perkiraan waktu antrean (supabase-shop-settings.sql)
// - Jam buka toko   -> status buka/tutup (supabase-shop-hours.sql)
// - Info pembayaran -> rekening / e-wallet toko (supabase-payment.sql)
// - Pengantaran     -> lokasi toko, kurir, tarif ongkir, QRIS (supabase-delivery.sql)
// Semua akun boleh membaca, hanya admin yang boleh menyimpan (dijaga RLS).
// =====================================================================
import { supabase } from "../lib/supabase";
import { normalizeWhatsapp } from "./contact"; // FITUR CHAT TOKO
import type { DeliveryRates } from "./location";

export interface ShopSettings {
  prepMinutes: number; // persiapan tiap pesanan (menit)
  docBwSeconds: number; // dokumen hitam putih per lembar (detik)
  docColorSeconds: number; // dokumen berwarna per lembar (detik)
  photoSeconds: number; // foto per lembar (detik)
  posterMinutes: number; // poster per lembar (menit)
  bindingMinutes: number; // jilid per pesanan (menit)
  laminatingMinutes: number; // laminasi per pesanan (menit)
  // FITUR JAM BUKA
  openTime: string; // "08:00"
  closeTime: string; // "21:00"
  openDays: number[]; // 1 = Senin ... 7 = Minggu
  tempClosed: boolean; // tutup sementara (libur mendadak, printer rusak, dll.)
  acceptWhenClosed: boolean; // tetap terima pesanan saat tutup (dikerjakan saat buka)
  closedNote: string; // pesan untuk pelanggan saat tutup
  paymentInfo: string; // FITUR PEMBAYARAN: rekening / e-wallet toko
  // FITUR PENGANTARAN
  storeAddress: string; // alamat toko
  storeLat: number; // titik toko (dipakai menghitung jarak)
  storeLng: number;
  deliveryEnabled: boolean; // kurir tersedia (dimatikan kalau pegawai tidak ada)
  deliveryDays: number[]; // hari kurir bisa mengantar, 1 = Senin ... 7 = Minggu
  deliveryMaxKm: number; // jangkauan maksimal dari toko (area Malang)
  deliveryBaseFee: number; // tarif dasar ongkir (Rp)
  deliveryStepM: number; // kelipatan jarak (meter), mis. tiap 100 m
  deliveryStepFee: number; // tambahan ongkir tiap kelipatan (Rp)
  qrisUrl: string; // gambar QRIS toko untuk bayar ongkir
  whatsapp: string; // FITUR CHAT TOKO: nomor WA toko, format 62xxxx
}

export const DEFAULT_SHOP_SETTINGS: ShopSettings = {
  prepMinutes: 2,
  docBwSeconds: 10,
  docColorSeconds: 20,
  photoSeconds: 40,
  posterMinutes: 3,
  bindingMinutes: 5,
  laminatingMinutes: 3,
  openTime: "08:00",
  closeTime: "21:00",
  openDays: [1, 2, 3, 4, 5, 6],
  tempClosed: false,
  acceptWhenClosed: true,
  closedNote: "",
  paymentInfo:
    "Transfer ke BCA 1234567890 a.n. KlikPrint, atau ShopeePay/Gopay 085852167180.",
  storeAddress:
    "Jl. Karyawiguna No.152 A, Babatan, Tegalgondo, Kec. Karang Ploso, Kabupaten Malang, Jawa Timur 65143",
  storeLat: -7.921563, // Plus Code 6P4J3JH2+92
  storeLng: 112.600062,
  deliveryEnabled: true,
  deliveryDays: [1, 2, 3, 4, 5, 6],
  deliveryMaxKm: 15,
  deliveryBaseFee: 2000,
  deliveryStepM: 100,
  deliveryStepFee: 200,
  qrisUrl: "",
  whatsapp: "6285852167180", // FITUR CHAT TOKO: nomor WA toko, format 62xxxx
};

interface ShopSettingsRow {
  prep_minutes: number;
  doc_bw_seconds: number;
  doc_color_seconds: number;
  photo_seconds: number;
  poster_minutes: number;
  binding_minutes: number;
  laminating_minutes: number;
  open_time?: string; // "08:00:00"
  close_time?: string;
  open_days?: number[];
  temp_closed?: boolean;
  accept_when_closed?: boolean;
  closed_note?: string | null;
  payment_info?: string | null;
  store_address?: string | null;
  store_lat?: number;
  store_lng?: number;
  delivery_enabled?: boolean;
  delivery_days?: number[];
  delivery_max_km?: number | string; // numeric dari Postgres bisa datang sebagai teks
  delivery_base_fee?: number;
  delivery_step_m?: number;
  delivery_step_fee?: number;
  qris_url?: string | null;
  whatsapp?: string | null;
}

export async function fetchShopSettings(): Promise<ShopSettings> {
  const { data, error } = await supabase
    .from("shop_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return DEFAULT_SHOP_SETTINGS;
  const row = data as ShopSettingsRow;
  return {
    prepMinutes: row.prep_minutes,
    docBwSeconds: row.doc_bw_seconds,
    docColorSeconds: row.doc_color_seconds,
    photoSeconds: row.photo_seconds,
    posterMinutes: row.poster_minutes,
    bindingMinutes: row.binding_minutes,
    laminatingMinutes: row.laminating_minutes,
    openTime: (row.open_time ?? DEFAULT_SHOP_SETTINGS.openTime).slice(0, 5),
    closeTime: (row.close_time ?? DEFAULT_SHOP_SETTINGS.closeTime).slice(0, 5),
    openDays: row.open_days ?? DEFAULT_SHOP_SETTINGS.openDays,
    tempClosed: row.temp_closed ?? false,
    acceptWhenClosed: row.accept_when_closed ?? true,
    closedNote: row.closed_note ?? "",
    paymentInfo: row.payment_info ?? "",
    storeAddress: row.store_address ?? DEFAULT_SHOP_SETTINGS.storeAddress,
    storeLat: row.store_lat ?? DEFAULT_SHOP_SETTINGS.storeLat,
    storeLng: row.store_lng ?? DEFAULT_SHOP_SETTINGS.storeLng,
    deliveryEnabled: row.delivery_enabled ?? true,
    deliveryDays: row.delivery_days ?? DEFAULT_SHOP_SETTINGS.deliveryDays,
    deliveryMaxKm: Number(
      row.delivery_max_km ?? DEFAULT_SHOP_SETTINGS.deliveryMaxKm,
    ),
    deliveryBaseFee:
      row.delivery_base_fee ?? DEFAULT_SHOP_SETTINGS.deliveryBaseFee,
    deliveryStepM: row.delivery_step_m ?? DEFAULT_SHOP_SETTINGS.deliveryStepM,
    deliveryStepFee:
      row.delivery_step_fee ?? DEFAULT_SHOP_SETTINGS.deliveryStepFee,
    qrisUrl: row.qris_url ?? "",
    whatsapp: row.whatsapp ?? DEFAULT_SHOP_SETTINGS.whatsapp,
  };
}

export async function saveShopSettings(s: ShopSettings): Promise<void> {
  if (s.closeTime <= s.openTime)
    throw new Error("Jam tutup harus lebih akhir dari jam buka.");
  const whatsapp = normalizeWhatsapp(s.whatsapp); // FITUR CHAT TOKO
  if (!/^[0-9]{9,15}$/.test(whatsapp))
    throw new Error("Nomor WhatsApp toko belum benar. Contoh: 085852167180.");
  const { data, error } = await supabase
    .from("shop_settings")
    .update({
      prep_minutes: s.prepMinutes,
      doc_bw_seconds: s.docBwSeconds,
      doc_color_seconds: s.docColorSeconds,
      photo_seconds: s.photoSeconds,
      poster_minutes: s.posterMinutes,
      binding_minutes: s.bindingMinutes,
      laminating_minutes: s.laminatingMinutes,
      open_time: s.openTime,
      close_time: s.closeTime,
      open_days: [...s.openDays].sort(),
      temp_closed: s.tempClosed,
      accept_when_closed: s.acceptWhenClosed,
      closed_note: s.closedNote.trim() || null,
      payment_info: s.paymentInfo.trim() || null,
      // FITUR PENGANTARAN
      store_address: s.storeAddress.trim() || null,
      store_lat: s.storeLat,
      store_lng: s.storeLng,
      delivery_enabled: s.deliveryEnabled,
      delivery_days: [...s.deliveryDays].sort(),
      delivery_max_km: s.deliveryMaxKm,
      delivery_base_fee: s.deliveryBaseFee,
      delivery_step_m: s.deliveryStepM,
      delivery_step_fee: s.deliveryStepFee,
      qris_url: s.qrisUrl || null,
      whatsapp, // FITUR CHAT TOKO (supabase-extra.sql)
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1)
    .select("id");
  if (error) throw error;
  // RLS menolak tanpa error -> 0 baris berubah
  if (!data || data.length === 0)
    throw new Error("Hanya admin yang boleh mengubah pengaturan toko.");
}

// Rumus yang sama dengan estimate_print_minutes() di Supabase, untuk contoh di layar
export function previewMinutes(
  s: ShopSettings,
  kind: "bw" | "color" | "photo" | "poster",
  sheets: number,
  binding = false,
  laminating = false,
): number {
  const perSheetSeconds =
    kind === "poster"
      ? s.posterMinutes * 60
      : kind === "photo"
        ? s.photoSeconds
        : kind === "color"
          ? s.docColorSeconds
          : s.docBwSeconds;
  return (
    s.prepMinutes +
    Math.ceil((Math.max(1, sheets) * perSheetSeconds) / 60) +
    (binding ? s.bindingMinutes : 0) +
    (laminating ? s.laminatingMinutes : 0)
  );
}

// ---------- FITUR JAM BUKA: status toko saat ini (dihitung server, jam WIB) ----------
export interface ShopStatus {
  isOpen: boolean;
  nextOpenAt: Date | null; // null = tutup sementara (belum tahu kapan buka)
  openTime: string;
  closeTime: string;
  openDays: number[];
  tempClosed: boolean;
  acceptWhenClosed: boolean;
  closedNote: string;
}

export async function fetchShopStatus(): Promise<ShopStatus | null> {
  const { data, error } = await supabase.rpc("get_shop_status");
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  return {
    isOpen: !!row.is_open,
    nextOpenAt: row.next_open_at ? new Date(row.next_open_at) : null,
    openTime: row.open_time,
    closeTime: row.close_time,
    openDays: row.open_days ?? [],
    tempClosed: !!row.temp_closed,
    acceptWhenClosed: row.accept_when_closed ?? true,
    closedNote: row.closed_note ?? "",
  };
}

// ---------- FITUR PENGANTARAN ----------
// Hari ini (jam WIB) termasuk hari kurir tersedia? 1 = Senin ... 7 = Minggu
export function isDeliveryAvailableToday(
  s: ShopSettings,
  now = new Date(),
): boolean {
  const wib = new Date(
    now.getTime() + (now.getTimezoneOffset() + 7 * 60) * 60 * 1000,
  );
  const isoDay = wib.getDay() === 0 ? 7 : wib.getDay();
  return s.deliveryEnabled && s.deliveryDays.includes(isoDay);
}

// Pengaturan toko -> tarif ongkir untuk dihitung di HP
export const toDeliveryRates = (s: ShopSettings): DeliveryRates => ({
  storeLat: s.storeLat,
  storeLng: s.storeLng,
  maxKm: s.deliveryMaxKm,
  baseFee: s.deliveryBaseFee,
  stepM: s.deliveryStepM,
  stepFee: s.deliveryStepFee,
});

// Pesan untuk pelanggan saat kurir tidak tersedia
export function deliveryUnavailableMessage(s: ShopSettings): string {
  if (!s.deliveryEnabled)
    return "Kurir sedang tidak tersedia. Silakan ambil di toko.";
  const days = [...s.deliveryDays]
    .sort()
    .map((d) => DAY_LABELS[d - 1])
    .join(", ");
  return days
    ? `Kurir hanya mengantar hari ${days}. Hari ini silakan ambil di toko.`
    : "Kurir sedang tidak tersedia.";
}

export const DAY_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]; // index 0 = hari 1 (Senin)

// "08:00" -> "08.00" (format jam Indonesia)
export const formatClock = (hhmm: string): string => hhmm.replace(":", ".");

// Tanggal -> "hari ini 08.00" / "besok 08.00" / "Senin 08.00"
export const formatOpenAt = (d: Date): string => {
  const time = d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return `hari ini ${time}`;
  if (d.toDateString() === tomorrow.toDateString()) return `besok ${time}`;
  return `${d.toLocaleDateString("id-ID", { weekday: "long" })} ${time}`;
};
