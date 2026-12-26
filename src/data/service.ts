import { Ionicons } from "@expo/vector-icons";

// ---------- TYPE & INTERFACE ----------
export type ServiceType = "dokumen" | "foto" | "poster";
// menunggu -> dicetak -> siap (siap diambil) -> selesai (sudah diambil), atau dibatalkan
export type OrderStatus =
  | "menunggu"
  | "dicetak"
  | "siap"
  | "selesai"
  | "dibatalkan";
// FITUR PEMBAYARAN
export type PaymentMethod = "tunai" | "transfer";
export type PaymentStatus =
  | "belum_bayar"
  | "menunggu_verifikasi"
  | "lunas"
  | "ditolak";
// FITUR PENGANTARAN: ambil sendiri di toko / diantar kurir toko
export type Fulfillment = "ambil" | "antar";
// FITUR PENGANTARAN: ongkir dibayar terpisah, tunai ke kurir atau scan QRIS toko
export type DeliveryPayMethod = "tunai" | "qris";
// MODUL 5: asal file yang akan dicetak
export type AttachmentSource = "dokumen" | "kamera" | "galeri";

// MODUL 5: file yang dilampirkan ke pesanan (dari document picker, kamera, atau galeri)
export interface Attachment {
  name: string; // nama file, contoh "Makalah.pdf"
  uri: string; // lokasi file di perangkat
  size?: number; // ukuran dalam byte (kamera tidak memberi ukuran)
  mimeType?: string; // jenis file, contoh "application/pdf" atau "image/jpeg"
  source: AttachmentSource;
  path?: string; // FITUR STORAGE: lokasi file di Supabase Storage (bucket "order-files")
}

export interface Service {
  readonly id: string;
  name: string;
  description: string;
  price: number; // harga dasar per lembar (opsi cetak menambah harga, lihat printOptions.ts)
  type: ServiceType;
  icon: keyof typeof Ionicons.glyphMap;
  badge?: string; // opsional
}

export interface Order {
  readonly id: string; // id baris di Supabase (uuid)
  code?: string; // kode pendek untuk ditampilkan, contoh "KP-3F9A2C"
  title: string;
  total: number;
  status: OrderStatus;
  serviceName?: string; // opsional: diisi saat pesanan dibuat dari form
  sheets?: number; // opsional: jumlah lembar
  printOptions?: string; // FITUR OPSI CETAK: ringkasan opsi, contoh "A4 · Berwarna · Jilid spiral"
  unitPrice?: number; // FITUR OPSI CETAK: harga per lembar setelah opsi
  queueNo?: number; // FITUR ANTREAN: nomor antrean harian, contoh 12
  estMinutes?: number; // FITUR ANTREAN: perkiraan lama pengerjaan (menit)
  notes?: string; // FITUR CATATAN: pesan pelanggan untuk admin, contoh "Halaman 3-10 saja"
  printSelection?: Record<string, string>; // FITUR PESAN ULANG: id opsi yang dipilih, contoh { paper: "a4" }
  paymentMethod?: PaymentMethod; // FITUR PEMBAYARAN: tunai di kasir / transfer
  paymentStatus?: PaymentStatus; // FITUR PEMBAYARAN
  paymentProofPath?: string; // FITUR PEMBAYARAN: foto bukti transfer di Storage
  paymentNote?: string; // FITUR PEMBAYARAN: alasan bukti ditolak
  paidAt?: string; // FITUR PEMBAYARAN: waktu ditandai lunas
  fulfillment?: Fulfillment; // FITUR PENGANTARAN: "ambil" (bawaan) atau "antar"
  deliveryFee?: number; // FITUR PENGANTARAN: ongkir (dihitung ulang oleh server)
  deliveryDistanceKm?: number; // FITUR PENGANTARAN: jarak dari toko (km)
  deliveryAddress?: string; // FITUR PENGANTARAN: detail alamat dari pelanggan
  deliveryLat?: number; // FITUR PENGANTARAN: titik GPS tujuan
  deliveryLng?: number;
  deliveryPayMethod?: DeliveryPayMethod; // FITUR PENGANTARAN: cara bayar ongkir
  deliveryPayStatus?: PaymentStatus; // FITUR PENGANTARAN: status bayar ongkir (terpisah)
  deliveryProofPath?: string; // FITUR PENGANTARAN: bukti bayar ongkir di Storage
  deliveryPaidAt?: string;
  discount?: number; // opsional: potongan dari kode promo
  voucherCode?: string; // opsional: kode promo yang dipakai
  rating?: number; // FITUR RATING: bintang 1-5 dari pelanggan
  review?: string; // FITUR RATING: ulasan singkat
  ratedAt?: string; // FITUR RATING: waktu ulasan dikirim
  attachment?: Attachment; // MODUL 5: file yang akan dicetak
  // Data pemesan (dipakai di tampilan admin)
  customerName?: string;
  customerEmail?: string;
  userId?: string; // MODUL 6: pemilik pesanan (tujuan push notification)
  createdAt?: string;
}

// ---------- ARRAY OF OBJECTS ----------
export const services: Service[] = [
  {
    id: "1",
    name: "Cetak Dokumen",
    description: "PDF, Word, tugas kuliah",
    price: 500,
    type: "dokumen",
    icon: "document-text-outline",
    badge: "Populer",
  },
  {
    id: "2",
    name: "Cetak Foto",
    description: "Berbagai ukuran foto",
    price: 500,
    type: "foto",
    icon: "image-outline",
  },
  {
    id: "3",
    name: "Cetak Poster",
    description: "A3, A2, A1 untuk acara",
    price: 15000,
    type: "poster",
    icon: "easel-outline",
  },
];

// ---------- CUSTOM FUNCTION ----------
export const formatRupiah = (amount: number): string =>
  "Rp " + amount.toLocaleString("id-ID");

// MODUL 5: 254392 byte -> "248,4 KB"
export const formatFileSize = (bytes?: number): string => {
  if (bytes === undefined || bytes === null) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024)
    return `${(bytes / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;
};

// ADMIN: langkah berikutnya untuk setiap status (null = tidak ada aksi lagi)
// FITUR PENGANTARAN: untuk pesanan "antar", status "siap" berarti sedang diantar kurir
export const getNextStatus = (
  status: OrderStatus,
  fulfillment: Fulfillment = "ambil",
): { next: OrderStatus; label: string } | null => {
  const antar = fulfillment === "antar";
  if (status === "menunggu") return { next: "dicetak", label: "Mulai Cetak" };
  if (status === "dicetak")
    return {
      next: "siap",
      label: antar ? "Antar Sekarang" : "Tandai Siap Diambil",
    };
  if (status === "siap")
    return {
      next: "selesai",
      label: antar ? "Konfirmasi Sudah Sampai" : "Konfirmasi Sudah Diambil",
    };
  return null;
};

// FITUR PENGANTARAN: label cara terima pesanan
export const FULFILLMENT_LABEL: Record<Fulfillment, string> = {
  ambil: "Ambil di toko",
  antar: "Antar ke lokasi",
};
export const DELIVERY_PAY_METHOD_LABEL: Record<DeliveryPayMethod, string> = {
  tunai: "Tunai ke kurir",
  qris: "Scan QRIS",
};

// FITUR PEMBAYARAN: label & warna status pembayaran
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  tunai: "Tunai di kasir",
  transfer: "Transfer / e-wallet",
};
// FITUR PENGANTARAN: tunai pada pesanan antar dibayar ke kurir
export const paymentMethodLabel = (
  method: PaymentMethod,
  fulfillment: Fulfillment = "ambil",
): string =>
  method === "tunai" && fulfillment === "antar"
    ? "Tunai ke kurir"
    : PAYMENT_METHOD_LABEL[method];
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  belum_bayar: "Belum bayar",
  menunggu_verifikasi: "Menunggu verifikasi",
  lunas: "Lunas",
  ditolak: "Bukti ditolak",
};

// "2026-12-07T02:05:00Z" -> "7 Des, 09.05"
export const formatOrderTime = (iso?: string): string =>
  iso
    ? new Date(iso).toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";
