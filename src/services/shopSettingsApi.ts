// =====================================================================
// FITUR: PENGATURAN TOKO (tabel "shop_settings", lihat supabase-shop-settings.sql)
// Admin mengatur kecepatan cetak -> perkiraan waktu antrean ikut berubah.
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
}

export const DEFAULT_SHOP_SETTINGS: ShopSettings = {
  prepMinutes: 2,
  docBwSeconds: 10,
  docColorSeconds: 20,
  photoSeconds: 40,
  posterMinutes: 3,
  bindingMinutes: 5,
  laminatingMinutes: 3,
};

interface ShopSettingsRow {
  prep_minutes: number;
  doc_bw_seconds: number;
  doc_color_seconds: number;
  photo_seconds: number;
  poster_minutes: number;
  binding_minutes: number;
  laminating_minutes: number;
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
  };
}

export async function saveShopSettings(s: ShopSettings): Promise<void> {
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
