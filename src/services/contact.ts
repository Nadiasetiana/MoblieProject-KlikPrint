// =====================================================================
// FITUR CHAT TOKO: buka WhatsApp toko dengan pesan berisi kode pesanan
// Memakai Linking (bawaan React Native) + link resmi wa.me, tanpa library.
// =====================================================================
import { Linking } from "react-native";
import type { Order } from "../data/service";

// "0812-3456 7890" / "+62 812..." -> "6281234567890" (format yang diminta wa.me)
export function normalizeWhatsapp(raw: string): string {
  let n = raw.replace(/[^0-9]/g, "");
  if (n.startsWith("0")) n = "62" + n.slice(1);
  return n;
}

// "6281234567890" -> "0812-3456-7890" (untuk ditampilkan)
export function formatWhatsapp(raw: string): string {
  const n = normalizeWhatsapp(raw);
  const local = n.startsWith("62") ? "0" + n.slice(2) : n;
  return local.replace(/(\d{4})(\d{4})(\d+)/, "$1-$2-$3");
}

export async function chatShop(whatsapp: string, order?: Order): Promise<void> {
  const text = order
    ? `Halo KlikPrint, saya mau tanya soal pesanan ${order.code ?? ""} (${order.title}).`
    : "Halo KlikPrint, saya mau tanya soal layanan cetak.";
  const url = `https://wa.me/${normalizeWhatsapp(whatsapp)}?text=${encodeURIComponent(text)}`;
  // wa.me otomatis membuka aplikasi WhatsApp kalau terpasang, atau WhatsApp Web
  await Linking.openURL(url);
}
