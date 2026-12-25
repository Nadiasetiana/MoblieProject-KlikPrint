// =====================================================================
// FITUR: PENGATURAN TOKO (tabel "shop_settings")
// - Kecepatan cetak -> perkiraan waktu antrean (supabase-shop-settings.sql)
// - Jam buka toko   -> status buka/tutup (supabase-shop-hours.sql)
// - Info pembayaran -> rekening / e-wallet toko (supabase-payment.sql)
// Semua akun boleh membaca, hanya admin yang boleh menyimpan (dijaga RLS).
// =====================================================================
import { supabase } from "../lib/supabase";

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
  };
}

export async function saveShopSettings(s: ShopSettings): Promise<void> {
  if (s.closeTime <= s.openTime)
    throw new Error("Jam tutup harus lebih akhir dari jam buka.");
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
