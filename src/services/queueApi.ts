// =====================================================================
// FITUR: NOMOR ANTREAN + PERKIRAAN SELESAI (lihat supabase-queue.sql)
// Pelanggan hanya bisa melihat pesanannya sendiri (RLS), jadi posisi
// antrean dihitung di server lewat fungsi get_queue_info().
// =====================================================================
import { supabase } from "../lib/supabase";

export interface QueueInfo {
  queueNo: number | null; // nomor antrean hari itu, contoh 12
  ahead: number; // jumlah pesanan aktif yang masuk lebih dulu
  waitMinutes: number; // perkiraan menit sampai pesanan ini selesai dicetak
  startsAt: Date; // FITUR JAM BUKA: kapan mulai dikerjakan (sekarang, atau jam buka berikutnya)
}

export async function fetchQueueInfo(
  orderId: string,
): Promise<QueueInfo | null> {
  const { data, error } = await supabase.rpc("get_queue_info", {
    p_order_id: orderId,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  return {
    queueNo: row.queue_no ?? null,
    ahead: row.ahead ?? 0,
    waitMinutes: row.wait_minutes ?? 0,
    startsAt: row.starts_at ? new Date(row.starts_at) : new Date(),
  };
}

// 75 -> "±1 jam 15 menit", 20 -> "±20 menit"
export const formatDuration = (minutes: number): string => {
  const m = Math.max(1, Math.round(minutes));
  if (m < 60) return `±${m} menit`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `±${h} jam` : `±${h} jam ${rest} menit`;
};

// Perkiraan jam selesai: "14.35", "Besok, 08.10", atau "Senin, 08.20"
// (FITUR JAM BUKA: dihitung dari startsAt, jadi saat toko tutup mulai dari jam buka berikutnya)
export const formatEta = (
  minutes: number,
  startsAt: Date = new Date(),
): string => {
  const base = Math.max(startsAt.getTime(), Date.now());
  const eta = new Date(base + minutes * 60 * 1000);
  const time = eta.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (eta.toDateString() === new Date().toDateString()) return time;
  if (eta.toDateString() === tomorrow.toDateString()) return `Besok, ${time}`;
  return `${eta.toLocaleDateString("id-ID", { weekday: "long" })}, ${time}`;
};
