// =====================================================================
// FITUR: QR AMBIL PESANAN (sisi pelanggan)
// Saat pesanan "siap", pelanggan menunjukkan QR ini ke kasir.
// Admin memindainya di layar Scan QR (src/app/scan.tsx) lalu menandai
// pesanan sebagai "sudah diambil".
// Isi QR: "KLIKPRINT:<id pesanan>" (dibuat & dibaca oleh fungsi di bawah)
// =====================================================================
import { StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import type { Palette } from "../constants/palette";

const QR_PREFIX = "KLIKPRINT:";

// id pesanan -> teks QR
export const toPickupPayload = (orderId: string): string =>
  `${QR_PREFIX}${orderId}`;

// Teks hasil scan -> id pesanan (null kalau bukan QR KlikPrint)
export const parsePickupPayload = (data: string): string | null => {
  const text = data.trim();
  if (!text.startsWith(QR_PREFIX)) return null;
  const id = text.slice(QR_PREFIX.length);
  return id.length > 0 ? id : null;
};

type Props = {
  orderId: string;
  code: string; // kode pendek, contoh "KP-3F9A2C"
  c: Palette;
  hint?: string; // FITUR PENGANTARAN: teks petunjuk lain untuk pesanan yang diantar
};

export default function PickupQR({ orderId, code, c, hint }: Props) {
  return (
    <View style={styles.wrap}>
      {/* QR selalu hitam di atas putih supaya mudah dipindai, juga di mode gelap */}
      <View style={styles.qrBox}>
        <QRCode
          value={toPickupPayload(orderId)}
          size={180}
          color="#000000"
          backgroundColor="#FFFFFF"
        />
      </View>
      <Text style={[styles.code, { color: c.text }]}>{code}</Text>
      <Text style={[styles.hint, { color: c.muted }]}>
        {hint ??
          "Tunjukkan QR ini ke kasir saat mengambil pesanan. Kalau QR tidak terbaca, sebutkan kode di atas."}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center" },
  qrBox: { backgroundColor: "#FFFFFF", padding: 14, borderRadius: 18 },
  code: { fontSize: 20, fontWeight: "800", letterSpacing: 2, marginTop: 12 },
  hint: { fontSize: 13, textAlign: "center", marginTop: 6, lineHeight: 19 },
});
