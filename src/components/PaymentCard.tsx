// =====================================================================
// FITUR: PEMBAYARAN (kartu di Detail Pesanan)
// Pelanggan : lihat cara bayar, unggah foto bukti transfer
// Admin     : lihat bukti, tandai Lunas / tolak bukti
// Alur & aturan server ada di supabase-payment.sql
// =====================================================================
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "../constants/authcontext";
import { useOrders } from "../constants/ordercontext";
import type { Palette } from "../constants/palette";
import {
  formatOrderTime,
  formatRupiah,
  PAYMENT_STATUS_LABEL,
  paymentMethodLabel,
  type Order,
  type PaymentStatus,
} from "../data/service";
import { submitPaymentProof, updatePaymentStatus } from "../services/orderApi";
import { fetchShopSettings } from "../services/shopSettingsApi";
import { getOrderFileUrl, uploadOrderFile } from "../services/storageApi";

const REJECT_NOTE =
  "Bukti transfer tidak sesuai. Silakan unggah ulang bukti yang benar.";

type Props = { order: Order; isAdmin: boolean; c: Palette };

export default function PaymentCard({ order, isAdmin, c }: Props) {
  const { user } = useAuth();
  const { refresh } = useOrders();
  const method = order.paymentMethod ?? "tunai";
  const status: PaymentStatus = order.paymentStatus ?? "belum_bayar";

  const [paymentInfo, setPaymentInfo] = useState("");
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<"upload" | "lunas" | "tolak" | null>(null);
  const [message, setMessage] = useState("");

  // Info rekening toko (diatur admin di Atur Toko)
  useEffect(() => {
    if (method !== "transfer") return;
    fetchShopSettings()
      .then((s) => setPaymentInfo(s.paymentInfo))
      .catch(() => setPaymentInfo(""));
  }, [method]);

  // Foto bukti dari Storage (link sementara)
  useEffect(() => {
    setProofUrl(null);
    if (!order.paymentProofPath) return;
    getOrderFileUrl(order.paymentProofPath)
      .then(setProofUrl)
      .catch(() => setProofUrl(null));
  }, [order.paymentProofPath]);

  const statusColor =
    status === "lunas"
      ? { fg: c.success, bg: c.successSoft }
      : status === "menunggu_verifikasi"
        ? { fg: c.info, bg: c.infoSoft }
        : status === "ditolak"
          ? { fg: c.danger, bg: c.dangerSoft }
          : { fg: c.warning, bg: c.warningSoft };

  // PELANGGAN: pilih foto bukti dari galeri -> unggah -> kirim ke server
  const uploadProof = async () => {
    if (!user) return;
    const { status: perm } =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm !== "granted") {
      Alert.alert(
        "Izin ditolak",
        "KlikPrint butuh izin galeri untuk memilih foto bukti transfer.",
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (result.canceled || result.assets.length === 0) return;
    const photo = result.assets[0];

    setBusy("upload");
    setMessage("");
    try {
      const path = await uploadOrderFile(user.id, {
        name: `Bukti_${order.code ?? order.id}.jpg`,
        uri: photo.uri,
        size: photo.fileSize,
        mimeType: photo.mimeType ?? "image/jpeg",
        source: "galeri",
      });
      await submitPaymentProof(order.id, path);
      await refresh();
      setMessage("Bukti terkirim. Admin akan mengeceknya.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Bukti gagal dikirim.");
    } finally {
      setBusy(null);
    }
  };

  // ADMIN: tandai lunas / tolak bukti
  const setPayment = async (next: PaymentStatus) => {
    setBusy(next === "lunas" ? "lunas" : "tolak");
    setMessage("");
    try {
      await updatePaymentStatus(
        order.id,
        next,
        next === "ditolak" ? REJECT_NOTE : undefined,
      );
      await refresh();
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Gagal mengubah pembayaran.",
      );
    } finally {
      setBusy(null);
    }
  };

  const canUpload =
    !isAdmin &&
    method === "transfer" &&
    status !== "lunas" &&
    order.status !== "dibatalkan";

  return (
    <View>
      <View style={styles.head}>
        <Ionicons name="wallet-outline" size={20} color={c.primary} />
        <Text style={[styles.title, { color: c.text }]}>Pembayaran</Text>
        <Text
          style={[
            styles.chip,
            { color: statusColor.fg, backgroundColor: statusColor.bg },
          ]}
        >
          {PAYMENT_STATUS_LABEL[status]}
        </Text>
      </View>

      <View style={styles.row}>
        <Text style={[styles.label, { color: c.muted }]}>Metode</Text>
        <Text style={[styles.value, { color: c.text }]}>
          {paymentMethodLabel(method, order.fulfillment)}
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, { color: c.muted }]}>Tagihan</Text>
        <Text style={[styles.value, { color: c.primary }]}>
          {formatRupiah(order.total)}
        </Text>
      </View>
      {status === "lunas" && order.paidAt ? (
        <View style={styles.row}>
          <Text style={[styles.label, { color: c.muted }]}>Lunas pada</Text>
          <Text style={[styles.value, { color: c.success }]}>
            {formatOrderTime(order.paidAt)}
          </Text>
        </View>
      ) : null}

      {/* Petunjuk untuk pelanggan */}
      {!isAdmin && status !== "lunas" ? (
        method === "tunai" ? (
          <Text style={[styles.hint, { color: c.muted }]}>
            {order.fulfillment === "antar"
              ? "Bayar tunai ke kurir saat pesanan sampai."
              : "Bayar tunai di kasir saat mengambil pesanan."}
          </Text>
        ) : (
          <View style={[styles.infoBox, { backgroundColor: c.primarySoft }]}>
            <Text style={[styles.infoTitle, { color: c.primary }]}>
              Cara bayar
            </Text>
            <Text style={[styles.infoText, { color: c.text }]}>
              {paymentInfo || "Info rekening belum diatur admin."}
            </Text>
            <Text style={[styles.hint, { color: c.muted, marginTop: 6 }]}>
              Setelah transfer {formatRupiah(order.total)}, unggah foto /
              screenshot buktinya di bawah.
            </Text>
          </View>
        )
      ) : null}

      {status === "ditolak" && order.paymentNote ? (
        <Text style={[styles.hint, { color: c.danger }]}>
          {order.paymentNote}
        </Text>
      ) : null}
      {status === "menunggu_verifikasi" && !isAdmin ? (
        <Text style={[styles.hint, { color: c.info }]}>
          Bukti sudah terkirim, menunggu dicek admin.
        </Text>
      ) : null}

      {/* Foto bukti (pelanggan & admin) */}
      {proofUrl ? (
        <Pressable onPress={() => WebBrowser.openBrowserAsync(proofUrl)}>
          <Image
            source={{ uri: proofUrl }}
            style={[styles.proof, { backgroundColor: c.surfaceAlt }]}
            resizeMode="contain"
          />
          <Text style={[styles.hint, { color: c.muted, textAlign: "center" }]}>
            Ketuk untuk memperbesar
          </Text>
        </Pressable>
      ) : null}

      {canUpload ? (
        <Pressable
          style={[
            styles.button,
            { backgroundColor: c.primary },
            busy && { opacity: 0.6 },
          ]}
          onPress={uploadProof}
          disabled={busy !== null}
        >
          {busy === "upload" ? (
            <ActivityIndicator color={c.onPrimary} />
          ) : (
            <>
              <Ionicons
                name="cloud-upload-outline"
                size={18}
                color={c.onPrimary}
              />
              <Text style={[styles.buttonText, { color: c.onPrimary }]}>
                {order.paymentProofPath
                  ? "Unggah Ulang Bukti"
                  : "Unggah Bukti Transfer"}
              </Text>
            </>
          )}
        </Pressable>
      ) : null}

      {/* Aksi admin */}
      {isAdmin && status !== "lunas" && order.status !== "dibatalkan" ? (
        <View style={styles.actions}>
          {status === "menunggu_verifikasi" ? (
            <Pressable
              style={[
                styles.button,
                styles.half,
                { backgroundColor: c.dangerSoft },
              ]}
              onPress={() => setPayment("ditolak")}
              disabled={busy !== null}
            >
              {busy === "tolak" ? (
                <ActivityIndicator color={c.danger} />
              ) : (
                <Text style={[styles.buttonText, { color: c.danger }]}>
                  Tolak Bukti
                </Text>
              )}
            </Pressable>
          ) : null}
          <Pressable
            style={[styles.button, styles.half, { backgroundColor: c.success }]}
            onPress={() => setPayment("lunas")}
            disabled={busy !== null}
          >
            {busy === "lunas" ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                <Text style={[styles.buttonText, { color: "#FFFFFF" }]}>
                  Tandai Lunas
                </Text>
              </>
            )}
          </Pressable>
        </View>
      ) : null}

      {message ? (
        <Text style={[styles.hint, { color: c.info, textAlign: "center" }]}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  title: { fontSize: 15, fontWeight: "800", flex: 1 },
  chip: {
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 5,
    gap: 12,
  },
  label: { fontSize: 14 },
  value: { fontSize: 14, fontWeight: "700", flexShrink: 1, textAlign: "right" },
  hint: { fontSize: 12, marginTop: 8, lineHeight: 17 },
  infoBox: { borderRadius: 14, padding: 12, marginTop: 8 },
  infoTitle: { fontSize: 12, fontWeight: "800", marginBottom: 4 },
  infoText: { fontSize: 14, fontWeight: "600", lineHeight: 20 },
  proof: { width: "100%", height: 200, borderRadius: 14, marginTop: 10 },
  button: {
    flexDirection: "row",
    gap: 8,
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  buttonText: { fontWeight: "800", fontSize: 14 },
  actions: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
});
