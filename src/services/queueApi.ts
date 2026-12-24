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

// Perkiraan jam selesai dari sekarang: "14.35" atau "Besok, 08.10"
export const formatEta = (minutes: number): string => {
  const eta = new Date(Date.now() + minutes * 60 * 1000);
  const time = eta.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return eta.toDateString() === new Date().toDateString()
    ? time
    : `Besok, ${time}`;
};
