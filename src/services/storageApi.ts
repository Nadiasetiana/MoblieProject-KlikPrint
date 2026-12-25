// =====================================================================
// FITUR: FILE CETAK DI SUPABASE STORAGE (bucket "order-files", lihat supabase-storage.sql)
// - Pelanggan: file dari dokumen / kamera / galeri diunggah saat pesanan dibuat
// - Admin    : membuka / mengunduh file lewat signed URL (link sementara)
// Bucket bersifat PRIVAT: file hanya bisa dibuka pemiliknya dan admin.
// Lokasi file: <user_id>/<waktu>-<nama-file>
// =====================================================================
import { File } from "expo-file-system";
import { Platform } from "react-native";
import type { Attachment } from "../data/service";
import { supabase } from "../lib/supabase";

export const ORDER_FILES_BUCKET = "order-files";
export const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB (sama dengan batas bucket)

// "Makalah Basis Data (final).pdf" -> "Makalah_Basis_Data_final_.pdf"
const safeFileName = (name: string) =>
  name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);

// Baca isi file dari HP (atau browser) menjadi ArrayBuffer untuk diunggah
async function readFileBytes(uri: string): Promise<ArrayBuffer> {
  if (Platform.OS === "web") {
    // Di web, uri berupa blob:/data: URL -> cukup pakai fetch
    const response = await fetch(uri);
    return response.arrayBuffer();
  }
  return new File(uri).arrayBuffer(); // expo-file-system: baca file lokal di HP
}

// Unggah file pesanan, mengembalikan lokasi file (path) di bucket
export async function uploadOrderFile(
  userId: string,
  attachment: Attachment,
): Promise<string> {
  if (attachment.size && attachment.size > MAX_FILE_SIZE) {
    throw new Error("Ukuran file maksimal 20 MB.");
  }
  const path = `${userId}/${Date.now()}-${safeFileName(attachment.name)}`;
  const bytes = await readFileBytes(attachment.uri);

  const { error } = await supabase.storage
    .from(ORDER_FILES_BUCKET)
    .upload(path, bytes, {
      contentType: attachment.mimeType ?? "application/octet-stream",
      upsert: false,
    });
  if (error) throw new Error(`File gagal diunggah: ${error.message}`);
  return path;
}

// FITUR PENGANTARAN: gambar QRIS toko di bucket PUBLIK "shop-assets" (hanya admin yang bisa mengunggah)
export const SHOP_ASSETS_BUCKET = "shop-assets";
export async function uploadShopAsset(attachment: Attachment): Promise<string> {
  const path = `qris/${Date.now()}-${safeFileName(attachment.name)}`;
  const bytes = await readFileBytes(attachment.uri);
  const { error } = await supabase.storage
    .from(SHOP_ASSETS_BUCKET)
    .upload(path, bytes, {
      contentType: attachment.mimeType ?? "image/jpeg",
      upsert: true,
    });
  if (error) throw new Error(`Gambar gagal diunggah: ${error.message}`);
  return supabase.storage.from(SHOP_ASSETS_BUCKET).getPublicUrl(path).data
    .publicUrl;
}

// Link sementara (berlaku 1 jam) untuk membuka / mengunduh file
export async function getOrderFileUrl(
  path: string,
  download = false,
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(ORDER_FILES_BUCKET)
    .createSignedUrl(path, 60 * 60, download ? { download: true } : undefined);
  if (error || !data)
    throw new Error("File tidak bisa dibuka. Coba lagi nanti.");
  return data.signedUrl;
}
