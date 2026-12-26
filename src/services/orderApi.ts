// =====================================================================
// DATABASE PESANAN (tabel "orders" di Supabase, lihat supabase-admin.sql)
// RLS di Supabase yang menentukan siapa melihat apa:
//   - pelanggan : hanya pesanan miliknya
//   - admin     : semua pesanan + boleh mengubah status
// =====================================================================
import type {
  AttachmentSource,
  DeliveryPayMethod,
  Fulfillment,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "../data/service";
import { supabase } from "../lib/supabase";

// Bentuk satu baris di tabel orders
interface OrderRow {
  id: string;
  user_id: string;
  title: string;
  total: number;
  status: OrderStatus;
  created_at: string;
  customer_name: string | null;
  customer_email: string | null;
  service_name: string | null;
  sheets: number | null;
  discount: number | null;
  voucher_code: string | null;
  file_name: string | null;
  file_size: number | null;
  file_type: string | null;
  file_source: string | null;
  file_path: string | null; // FITUR STORAGE: lokasi file di Supabase Storage
  print_options: string | null; // FITUR OPSI CETAK: ringkasan opsi cetak
  unit_price: number | null; // FITUR OPSI CETAK: harga per lembar
  queue_no: number | null; // FITUR ANTREAN: diisi otomatis oleh trigger di Supabase
  est_minutes: number | null; // FITUR ANTREAN: diisi otomatis oleh trigger di Supabase
  notes: string | null; // FITUR CATATAN: pesan pelanggan untuk admin
  print_selection: Record<string, string> | null; // FITUR PESAN ULANG: opsi cetak (JSON)
  payment_method: PaymentMethod | null; // FITUR PEMBAYARAN
  payment_status: PaymentStatus | null; // FITUR PEMBAYARAN
  payment_proof_path: string | null; // FITUR PEMBAYARAN
  payment_note: string | null; // FITUR PEMBAYARAN
  paid_at: string | null; // FITUR PEMBAYARAN
  fulfillment: Fulfillment | null; // FITUR PENGANTARAN
  delivery_fee: number | null; // FITUR PENGANTARAN
  delivery_distance_km: number | string | null; // FITUR PENGANTARAN (numeric bisa datang sebagai teks)
  delivery_address: string | null; // FITUR PENGANTARAN
  delivery_lat: number | null; // FITUR PENGANTARAN
  delivery_lng: number | null; // FITUR PENGANTARAN
  delivery_pay_method: DeliveryPayMethod | null; // FITUR PENGANTARAN: bayar ongkir terpisah
  delivery_pay_status: PaymentStatus | null;
  delivery_proof_path: string | null;
  delivery_paid_at: string | null;
  rating: number | null; // FITUR RATING (supabase-extra.sql)
  review: string | null;
  rated_at: string | null;
}

// Data yang dikirim saat membuat pesanan (id & status dibuat oleh database)
export type NewOrderInput = Omit<
  Order,
  | "id"
  | "code"
  | "status"
  | "createdAt"
  | "customerName"
  | "customerEmail"
  | "userId"
>;

// uuid "3f9a2c1e-..." -> kode pendek "KP-3F9A2C" agar mudah disebut ke kasir
export const toOrderCode = (id: string): string =>
  "KP-" + id.replace(/-/g, "").slice(0, 6).toUpperCase();

// Baris database -> objek Order yang dipakai di layar
const fromRow = (row: OrderRow): Order => ({
  id: row.id,
  code: toOrderCode(row.id),
  title: row.title,
  total: row.total,
  status: row.status,
  createdAt: row.created_at,
  userId: row.user_id, // MODUL 6: pemilik pesanan (tujuan push notification)
  customerName: row.customer_name ?? undefined,
  customerEmail: row.customer_email ?? undefined,
  serviceName: row.service_name ?? undefined,
  sheets: row.sheets ?? undefined,
  printOptions: row.print_options ?? undefined, // FITUR OPSI CETAK
  unitPrice: row.unit_price ?? undefined, // FITUR OPSI CETAK
  queueNo: row.queue_no ?? undefined, // FITUR ANTREAN
  estMinutes: row.est_minutes ?? undefined, // FITUR ANTREAN
  notes: row.notes ?? undefined, // FITUR CATATAN
  printSelection: row.print_selection ?? undefined, // FITUR PESAN ULANG
  paymentMethod: row.payment_method ?? "tunai", // FITUR PEMBAYARAN
  paymentStatus: row.payment_status ?? "belum_bayar", // FITUR PEMBAYARAN
  paymentProofPath: row.payment_proof_path ?? undefined, // FITUR PEMBAYARAN
  paymentNote: row.payment_note ?? undefined, // FITUR PEMBAYARAN
  paidAt: row.paid_at ?? undefined, // FITUR PEMBAYARAN
  fulfillment: row.fulfillment ?? "ambil", // FITUR PENGANTARAN
  deliveryFee: row.delivery_fee ?? undefined, // FITUR PENGANTARAN
  deliveryDistanceKm:
    row.delivery_distance_km != null
      ? Number(row.delivery_distance_km)
      : undefined, // FITUR PENGANTARAN
  deliveryAddress: row.delivery_address ?? undefined, // FITUR PENGANTARAN
  deliveryLat: row.delivery_lat ?? undefined, // FITUR PENGANTARAN
  deliveryLng: row.delivery_lng ?? undefined, // FITUR PENGANTARAN
  deliveryPayMethod: row.delivery_pay_method ?? "tunai", // FITUR PENGANTARAN
  deliveryPayStatus: row.delivery_pay_status ?? "belum_bayar", // FITUR PENGANTARAN
  deliveryProofPath: row.delivery_proof_path ?? undefined, // FITUR PENGANTARAN
  deliveryPaidAt: row.delivery_paid_at ?? undefined, // FITUR PENGANTARAN
  discount: row.discount ?? undefined,
  voucherCode: row.voucher_code ?? undefined,
  rating: row.rating ?? undefined, // FITUR RATING
  review: row.review ?? undefined,
  ratedAt: row.rated_at ?? undefined,
  attachment: row.file_name
    ? {
        name: row.file_name,
        uri: "", // file fisiknya diambil dari Storage lewat path di bawah
        size: row.file_size ?? undefined,
        mimeType: row.file_type ?? undefined,
        source: (row.file_source ?? "dokumen") as AttachmentSource,
        path: row.file_path ?? undefined, // FITUR STORAGE
      }
    : undefined,
});

// SELECT: terbaru di atas
export async function fetchOrders(): Promise<Order[]> {
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as OrderRow[]).map(fromRow);
}

// INSERT: simpan pesanan baru beserta nama & email pemesan
export async function insertOrder(
  input: NewOrderInput,
  customer: { id: string; name: string; email: string },
): Promise<Order> {
  const { data, error } = await supabase
    .from("orders")
    .insert({
      user_id: customer.id,
      customer_name: customer.name,
      customer_email: customer.email,
      title: input.title,
      total: input.total,
      service_name: input.serviceName ?? null,
      sheets: input.sheets ?? 1,
      print_options: input.printOptions ?? null, // FITUR OPSI CETAK
      unit_price: input.unitPrice ?? null, // FITUR OPSI CETAK
      notes: input.notes?.trim() ? input.notes.trim() : null, // FITUR CATATAN
      print_selection: input.printSelection ?? null, // FITUR PESAN ULANG
      payment_method: input.paymentMethod ?? "tunai", // FITUR PEMBAYARAN
      // FITUR PENGANTARAN: ongkir & jarak dihitung oleh server dari titik GPS (tidak masuk total)
      fulfillment: input.fulfillment ?? "ambil",
      delivery_pay_method:
        input.fulfillment === "antar"
          ? (input.deliveryPayMethod ?? "tunai")
          : "tunai",
      delivery_address:
        input.fulfillment === "antar"
          ? (input.deliveryAddress?.trim() ?? null)
          : null,
      delivery_lat:
        input.fulfillment === "antar" ? (input.deliveryLat ?? null) : null,
      delivery_lng:
        input.fulfillment === "antar" ? (input.deliveryLng ?? null) : null,
      discount: input.discount ?? 0,
      voucher_code: input.voucherCode ?? null,
      file_name: input.attachment?.name ?? null,
      file_size: input.attachment?.size ?? null,
      file_type: input.attachment?.mimeType ?? null,
      file_source: input.attachment?.source ?? null,
      file_path: input.attachment?.path ?? null, // FITUR STORAGE
    })
    .select()
    .single();
  // Pesan dari trigger server (mis. "Lokasi di luar area...") diteruskan apa adanya ke layar
  if (error) throw new Error(error.message);
  return fromRow(data as OrderRow);
}

// UPDATE status: hanya berhasil untuk admin (dijaga policy "Admin ubah pesanan")
export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<void> {
  const { data, error } = await supabase
    .from("orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  // RLS menolak tanpa error -> 0 baris berubah
  if (!data || data.length === 0)
    throw new Error("Hanya admin yang boleh mengubah status pesanan.");
}

// FITUR PEMBAYARAN: pelanggan mengirim bukti transfer (lewat fungsi server, lihat supabase-payment.sql)
export async function submitPaymentProof(
  orderId: string,
  path: string,
): Promise<void> {
  const { error } = await supabase.rpc("submit_payment_proof", {
    p_order_id: orderId,
    p_path: path,
  });
  if (error) throw new Error(error.message);
}

// FITUR PEMBAYARAN: admin menandai lunas / menolak bukti (dijaga policy "Admin ubah pesanan")
export async function updatePaymentStatus(
  id: string,
  status: PaymentStatus,
  note?: string,
): Promise<void> {
  const { data, error } = await supabase
    .from("orders")
    .update({
      payment_status: status,
      payment_note: note ?? null,
      paid_at: status === "lunas" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0)
    throw new Error("Hanya admin yang boleh mengubah status pembayaran.");
}

// FITUR PENGANTARAN: pelanggan mengirim bukti bayar ongkir (lihat supabase-delivery.sql)
export async function submitDeliveryProof(
  orderId: string,
  path: string,
): Promise<void> {
  const { error } = await supabase.rpc("submit_delivery_proof", {
    p_order_id: orderId,
    p_path: path,
  });
  if (error) throw new Error(error.message);
}

// FITUR PENGANTARAN: admin menandai ongkir lunas / menolak bukti
export async function updateDeliveryPayStatus(
  id: string,
  status: PaymentStatus,
): Promise<void> {
  const { data, error } = await supabase
    .from("orders")
    .update({
      delivery_pay_status: status,
      delivery_paid_at: status === "lunas" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0)
    throw new Error(
      "Hanya admin yang boleh mengubah status pembayaran ongkir.",
    );
}

// Cek apakah user ada di tabel admins (RLS hanya mengizinkan melihat baris sendiri)
export async function checkIsAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) return false; // tabel belum dibuat / gagal -> anggap pelanggan
  return data !== null;
}

// REALTIME: panggil onChange setiap ada pesanan baru / status berubah
export function subscribeOrders(onChange: () => void): () => void {
  const channel = supabase
    .channel("orders-changes")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "orders" },
      () => onChange(),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

// FITUR RATING: pelanggan memberi bintang & ulasan (dicek di server: milik sendiri & sudah selesai)
export async function submitReview(
  orderId: string,
  rating: number,
  review: string,
): Promise<void> {
  const { error } = await supabase.rpc("submit_review", {
    p_order_id: orderId,
    p_rating: rating,
    p_review: review,
  });
  if (error) throw new Error(error.message);
}
