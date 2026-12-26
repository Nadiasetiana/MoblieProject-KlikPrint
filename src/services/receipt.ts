// =====================================================================
// FITUR STRUK DIGITAL: buat PDF struk pesanan lalu bagikan
// - expo-print   : HTML struk -> file PDF (printToFileAsync)
// - expo-sharing : buka menu "Bagikan" bawaan HP (WhatsApp, Gmail, simpan, dll.)
// - expo-file-system : beri nama file yang rapi, contoh "Struk-KP-3F9A2C.pdf"
// Di web: langsung membuka dialog cetak browser (bisa "Simpan sebagai PDF").
// =====================================================================
import { File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import {
    DELIVERY_PAY_METHOD_LABEL,
    FULFILLMENT_LABEL,
    formatOrderTime,
    formatRupiah,
    paymentMethodLabel,
    type Order,
} from "../data/service";

const STORE_ADDRESS =
  "Jl. Karyawiguna No.152 A, Tegalgondo, Karang Ploso, Malang";

// teks dari pengguna dimasukkan ke HTML -> karakter khusus diamankan
const esc = (s?: string | null) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const row = (left: string, right: string, bold = false) =>
  `<tr${bold ? ' class="b"' : ""}><td>${left}</td><td class="r">${right}</td></tr>`;

export function buildReceiptHtml(order: Order): string {
  const sheets = order.sheets ?? 1;
  const unit = order.unitPrice ?? 0;
  const lines = unit ? unit * sheets : order.total + (order.discount ?? 0);
  const finishing = order.total + (order.discount ?? 0) - lines; // tambahan per pesanan (jilid, dll.)
  const paid = order.paymentStatus === "lunas";
  const isAntar = order.fulfillment === "antar";

  return `<!DOCTYPE html><html><head><meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; color: #14213D; margin: 0; padding: 32px 0; }
  .paper { width: 360px; margin: 0 auto; border: 1px solid #e5ddd0; border-radius: 14px; padding: 22px; }
  .head { display: flex; align-items: center; gap: 12px; border-bottom: 3px solid #14213D; padding-bottom: 12px; }
  .logo { width: 44px; height: 44px; border-radius: 11px; background: #14213D; display: flex; align-items: center; justify-content: center; }
  .logo span { color: #FCA311; font-weight: 800; font-size: 18px; }
  h1 { font-size: 20px; margin: 0; }
  .addr { font-size: 10px; color: #6E6A61; margin-top: 2px; }
  .badge { margin: 14px 0 4px; display: inline-block; padding: 4px 10px; border-radius: 8px; font-size: 11px; font-weight: 700;
           background: ${paid ? "#E3F2E8" : "#FDF0D9"}; color: ${paid ? "#2F7A4D" : "#9A6512"}; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  td { padding: 3px 0; vertical-align: top; }
  td.r { text-align: right; white-space: nowrap; }
  .muted td { color: #6E6A61; }
  .b td { font-weight: 800; font-size: 15px; padding-top: 6px; }
  hr { border: none; border-top: 1px dashed #bbb; margin: 10px 0; }
  .item { font-weight: 700; font-size: 13px; }
  .small { font-size: 11px; color: #6E6A61; }
  .foot { text-align: center; font-size: 11px; color: #6E6A61; margin-top: 16px; }
  .foot b { color: #FCA311; }
</style></head><body><div class="paper">
  <div class="head">
    <div class="logo"><span>KP</span></div>
    <div><h1>KlikPrint</h1><div class="addr">${STORE_ADDRESS}</div></div>
  </div>
  <div class="badge">${paid ? "LUNAS" : "BELUM DIBAYAR"}</div>
  <table class="muted">
    ${row("No. pesanan", esc(order.code ?? order.id))}
    ${row("Tanggal", order.createdAt ? esc(formatOrderTime(order.createdAt)) : "-")}
    ${row("Pelanggan", esc(order.customerName ?? "-"))}
    ${order.queueNo ? row("Antrean", `#${order.queueNo}`) : ""}
    ${row("Pengambilan", FULFILLMENT_LABEL[order.fulfillment ?? "ambil"])}
  </table>
  <hr />
  <div class="item">${esc(order.serviceName ?? "Cetak")}</div>
  <div class="small">${esc(order.title)}</div>
  ${order.printOptions ? `<div class="small">${esc(order.printOptions)}</div>` : ""}
  <table style="margin-top:6px">
    ${unit ? row(`${formatRupiah(unit)} × ${sheets} lembar`, formatRupiah(unit * sheets)) : row(`${sheets} lembar`, formatRupiah(lines))}
    ${finishing > 0 ? row("Finishing", formatRupiah(finishing)) : ""}
    ${order.discount ? row(`Promo ${esc(order.voucherCode ?? "")}`, "-" + formatRupiah(order.discount)) : ""}
  </table>
  <hr />
  <table>
    ${row("TOTAL CETAK", formatRupiah(order.total), true)}
    ${row("Pembayaran", esc(paymentMethodLabel(order.paymentMethod ?? "tunai", order.fulfillment)))}
    ${
      isAntar
        ? row(
            `Ongkir (${DELIVERY_PAY_METHOD_LABEL[order.deliveryPayMethod ?? "tunai"]}, terpisah)`,
            `${formatRupiah(order.deliveryFee ?? 0)}${order.deliveryPayStatus === "lunas" ? " ✓" : ""}`,
          )
        : ""
    }
  </table>
  <div class="foot">Terima kasih sudah cetak di KlikPrint!<br /><b>Cetak tinggal klik.</b></div>
</div></body></html>`;
}

// Buat PDF lalu buka menu bagikan (WhatsApp, Gmail, simpan ke File, dll.)
export async function shareReceipt(order: Order): Promise<void> {
  const html = buildReceiptHtml(order);

  if (Platform.OS === "web") {
    await Print.printAsync({ html }); // dialog cetak browser -> "Simpan sebagai PDF"
    return;
  }

  const { uri } = await Print.printToFileAsync({ html });

  // ganti nama file sementara menjadi "Struk-KP-XXXXXX.pdf" (kalau gagal, pakai nama asli)
  let shareUri = uri;
  try {
    const target = new File(
      Paths.cache,
      `Struk-${order.code ?? "KlikPrint"}.pdf`,
    );
    if (target.exists) target.delete();
    new File(uri).copy(target);
    shareUri = target.uri;
  } catch {
    shareUri = uri;
  }

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Fitur bagikan tidak tersedia di perangkat ini.");
  }
  await Sharing.shareAsync(shareUri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle: `Struk ${order.code ?? ""}`,
  });
}
