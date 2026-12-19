// =====================================================================
// MODUL 6: PUSH TOKEN DI SUPABASE (tabel "push_tokens", lihat supabase-push.sql)
// - Pelanggan menyimpan ExponentPushToken HP-nya setelah login
// - Admin mengambil token pelanggan untuk mengirim kabar status pesanan
// =====================================================================
import { Platform } from "react-native";
import type { Order, OrderStatus } from "../data/service";
import { supabase } from "../lib/supabase";
import { sendExpoPush, type PushMessage } from "./notifications";

// Simpan / perbarui token milik akun yang sedang login.
// Pakai fungsi SQL (rpc) supaya satu HP yang ganti akun tidak bentrok dengan RLS.
export async function savePushToken(token: string): Promise<void> {
  const { error } = await supabase.rpc("register_push_token", {
    p_token: token,
    p_platform: Platform.OS,
  });
  if (error) throw error;
}

// Token semua HP milik seorang pengguna (admin boleh membaca milik siapa saja)
export async function getPushTokensForUser(userId: string): Promise<string[]> {
  const { data, error } = await supabase.rpc("get_push_tokens", {
    p_user_id: userId,
  });
  if (error) throw error;
  return ((data ?? []) as { token: string }[]).map((row) => row.token);
}

// Isi notifikasi untuk setiap status baru
export function buildStatusMessage(
  order: Order,
  status: OrderStatus,
): PushMessage | null {
  const code = order.code ?? "Pesanan";
  const data = { screen: "/orders/[id]", orderId: order.id };
  switch (status) {
    case "dicetak":
      return {
        title: "Pesananmu sedang dicetak 🖨️",
        body: `${code} · ${order.title} sedang diproses.`,
        data,
      };
    case "siap":
      return {
        title: "Pesanan siap diambil ✅",
        body: `${code} sudah jadi. Ambil di toko ya!`,
        data,
      };
    case "selesai":
      return {
        title: "Terima kasih! 🎉",
        body: `${code} sudah diambil. Sampai jumpa lagi di KlikPrint.`,
        data,
      };
    case "dibatalkan":
      return {
        title: "Pesanan dibatalkan",
        body: `${code} dibatalkan oleh toko. Ketuk untuk detail.`,
        data,
      };
    default:
      return null;
  }
}

// Dipanggil setelah admin mengubah status: kirim push ke HP pemesan
export async function notifyCustomerStatus(
  order: Order,
  status: OrderStatus,
): Promise<number> {
  if (!order.userId) return 0;
  const message = buildStatusMessage(order, status);
  if (!message) return 0;
  const tokens = await getPushTokensForUser(order.userId);
  return sendExpoPush(tokens, message);
}
