// =====================================================================
// FITUR: PEMBAYARAN ONGKIR (terpisah dari pembayaran cetak)
// Pelanggan : tunai ke kurir, atau scan QRIS toko lalu unggah bukti
// Admin     : lihat bukti, tandai ongkir Lunas / tolak bukti
// Aturan server ada di supabase-delivery.sql (submit_delivery_proof)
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
    DELIVERY_PAY_METHOD_LABEL,
    formatOrderTime,
    formatRupiah,
    PAYMENT_STATUS_LABEL,
    type Order,
    type PaymentStatus,
} from "../data/service";
import {
    submitDeliveryProof,
    updateDeliveryPayStatus,
} from "../services/orderApi";
import { fetchShopSettings } from "../services/shopSettingsApi";
import { getOrderFileUrl, uploadOrderFile } from "../services/storageApi";

type Props = { order: Order; isAdmin: boolean; c: Palette };

export default function DeliveryPaymentCard({ order, isAdmin, c }: Props) {
  const { user } = useAuth();
  const { refresh } = useOrders();
  const method = order.deliveryPayMethod ?? "tunai";
  const status: PaymentStatus = order.deliveryPayStatus ?? "belum_bayar";
  const fee = order.deliveryFee ?? 0;

  const [qrisUrl, setQrisUrl] = useState("");
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<"upload" | "lunas" | "tolak" | null>(null);
  const [message, setMessage] = useState("");

  // Gambar QRIS toko (diunggah admin di Atur Toko)
  useEffect(() => {
    if (method !== "qris") return;
    fetchShopSettings()
      .then((s) => setQrisUrl(s.qrisUrl))
      .catch(() => setQrisUrl(""));
  }, [method]);

  // Foto bukti bayar ongkir dari Storage (link sementara)
  useEffect(() => {
    setProofUrl(null);
    if (!order.deliveryProofPath) return;
    getOrderFileUrl(order.deliveryProofPath)
      .then(setProofUrl)
      .catch(() => setProofUrl(null));
  }, [order.deliveryProofPath]);

  const statusColor =
    status === "lunas"
      ? { fg: c.success, bg: c.successSoft }
      : status === "menunggu_verifikasi"
        ? { fg: c.info, bg: c.infoSoft }
        : status === "ditolak"
          ? { fg: c.danger, bg: c.dangerSoft }
          : { fg: c.warning, bg: c.warningSoft };

  // PELANGGAN: pilih screenshot bukti -> unggah ke folder sendiri -> kirim ke server
  const uploadProof = async () => {
    if (!user) return;
    const { status: perm } =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm !== "granted") {
      Alert.alert(
        "Izin ditolak",
        "KlikPrint butuh izin galeri untuk memilih foto bukti bayar.",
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
        name: `Ongkir_${order.code ?? order.id}.jpg`,
        uri: photo.uri,
        size: photo.fileSize,
        mimeType: photo.mimeType ?? "image/jpeg",
        source: "galeri",
      });
      await submitDeliveryProof(order.id, path);
      await refresh();
      setMessage("Bukti bayar ongkir terkirim. Admin akan mengeceknya.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Bukti gagal dikirim.");
    } finally {
      setBusy(null);
    }
  };

  // ADMIN: tandai ongkir lunas / tolak bukti
  const setPayment = async (next: PaymentStatus) => {
    setBusy(next === "lunas" ? "lunas" : "tolak");
    setMessage("");
    try {
      await updateDeliveryPayStatus(order.id, next);
      await refresh();
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : "Gagal mengubah pembayaran ongkir.",
      );
    } finally {
      setBusy(null);
    }
  };

  const canUpload =
    !isAdmin &&
    method === "qris" &&
    status !== "lunas" &&
    order.status !== "dibatalkan";

  return (
    <View>
      <View style={styles.head}>
        <Ionicons name="receipt-outline" size={20} color={c.primary} />
        <Text style={[styles.title, { color: c.text }]}>Pembayaran Ongkir</Text>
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
          {DELIVERY_PAY_METHOD_LABEL[method]}
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.label, { color: c.muted }]}>Tagihan ongkir</Text>
        <Text style={[styles.value, { color: c.primary }]}>
          {formatRupiah(fee)}
        </Text>
      </View>
      {status === "lunas" && order.deliveryPaidAt ? (
        <View style={styles.row}>
          <Text style={[styles.label, { color: c.muted }]}>Lunas pada</Text>
          <Text style={[styles.value, { color: c.success }]}>
            {formatOrderTime(order.deliveryPaidAt)}
          </Text>
        </View>
      ) : null}

      {/* Petunjuk untuk pelanggan */}
      {!isAdmin && status !== "lunas" ? (
        method === "tunai" ? (
          <Text style={[styles.hint, { color: c.muted }]}>
            Siapkan uang pas {formatRupiah(fee)} untuk kurir saat pesanan
            sampai.
          </Text>
        ) : (
          <View style={[styles.infoBox, { backgroundColor: c.primarySoft }]}>
            <Text style={[styles.infoTitle, { color: c.primary }]}>
              Scan QRIS toko
            </Text>
            {qrisUrl ? (
              <Pressable onPress={() => WebBrowser.openBrowserAsync(qrisUrl)}>
                <Image
                  source={{ uri: qrisUrl }}
                  style={styles.qris}
                  resizeMode="contain"
                />
              </Pressable>
            ) : (
              <Text style={[styles.infoText, { color: c.text }]}>
                QRIS belum diunggah admin. Bayar tunai ke kurir dulu.
              </Text>
            )}
            <Text style={[styles.hint, { color: c.muted, marginTop: 6 }]}>
              Bayar {formatRupiah(fee)} lewat e-wallet / m-banking, lalu unggah
              screenshot buktinya di bawah.
            </Text>
          </View>
        )
      ) : null}

      {status === "ditolak" && !isAdmin ? (
        <Text style={[styles.hint, { color: c.danger }]}>
          Bukti bayar ongkir ditolak. Silakan unggah ulang bukti yang benar.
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
                {order.deliveryProofPath
                  ? "Unggah Ulang Bukti"
                  : "Unggah Bukti Bayar Ongkir"}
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
                  Ongkir Lunas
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
  infoTitle: { fontSize: 12, fontWeight: "800", marginBottom: 6 },
  infoText: { fontSize: 14, fontWeight: "600", lineHeight: 20 },
  qris: {
    width: "100%",
    height: 260,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
  },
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
