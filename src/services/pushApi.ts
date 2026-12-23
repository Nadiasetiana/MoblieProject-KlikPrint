// =====================================================================
// MODUL 6: PUSH TOKEN DI SUPABASE (tabel "push_tokens", lihat supabase-push.sql)
// - Setiap HP menyimpan ExponentPushToken-nya setelah login
// - SERVER Supabase (trigger di supabase-push-server.sql) memakai token ini
//   untuk mengirim kabar status pesanan, walaupun aplikasi sedang ditutup
// =====================================================================
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { supabase } from "../lib/supabase";

export const PUSH_TOKEN_KEY = "kp_push_token";

// Simpan / perbarui token milik akun yang sedang login (updated_at ikut diperbarui).
// Pakai fungsi SQL (rpc) supaya satu HP yang ganti akun tidak bentrok dengan RLS.
export async function savePushToken(token: string): Promise<void> {
  const { error } = await supabase.rpc("register_push_token", {
    p_token: token,
    p_platform: Platform.OS,
  });
  if (error) throw error;
  if (Platform.OS !== "web")
    await SecureStore.setItemAsync(PUSH_TOKEN_KEY, token);
}

// Lepas token HP ini dari akun: server tidak akan mengirim push ke HP ini lagi
export async function removePushToken(): Promise<void> {
  if (Platform.OS === "web") return;
  const token = await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
  if (!token) return;
  await supabase.rpc("unregister_push_token", { p_token: token });
  await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
}

// Perbarui updated_at token yang sudah tersimpan (dipanggil saat pesanan dibuat)
export async function touchStoredPushToken(): Promise<void> {
  if (Platform.OS === "web") return;
  const token = await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
  if (token) await savePushToken(token);
}
