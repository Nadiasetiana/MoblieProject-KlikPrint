// =====================================================================
// FITUR: SCAN QR AMBIL PESANAN (khusus admin)
// 1. Admin memindai QR di HP pelanggan (atau mengetik kode KP-XXXXXX)
// 2. Pesanan yang cocok ditampilkan beserta statusnya
// 3. Kalau statusnya "siap", admin menekan "Konfirmasi Sudah Diambil"
//    (pesanan antar: "Konfirmasi Sudah Sampai", dipindai kurir di lokasi pelanggan)
//    -> status jadi "selesai" (pelanggan otomatis dapat push dari server)
// Kamera memakai expo-camera (CameraView + barcodeScannerSettings).
// =====================================================================
import { Ionicons } from "@expo/vector-icons";
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from "expo-camera";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { GlassBackground, GlassFill } from "../components/Glass";
import { parsePickupPayload } from "../components/PickupQR";
import { useOrders } from "../constants/ordercontext";
import { getPalette, getStatusStyle } from "../constants/palette";
import { useTheme } from "../constants/themecontext";
import {
  DELIVERY_PAY_METHOD_LABEL,
  formatRupiah,
  FULFILLMENT_LABEL,
  PAYMENT_STATUS_LABEL,
} from "../data/service";

type ScanState =
  | { kind: "idle" } // kamera aktif, menunggu QR
  | { kind: "invalid" } // QR bukan milik KlikPrint
  | { kind: "notfound"; text: string } // QR / kode benar tapi pesanan tidak ada
  | { kind: "found"; orderId: string }; // pesanan ditemukan

export default function ScanPickupPage() {
  const router = useRouter();
  const { darkMode } = useTheme();
  const c = getPalette(darkMode);
  const { orders, isAdmin, setStatus } = useOrders();
  const [permission, requestPermission] = useCameraPermissions();

  const [scan, setScan] = useState<ScanState>({ kind: "idle" });
  const [manualCode, setManualCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  // onBarcodeScanned terpanggil berkali-kali per detik -> dikunci setelah QR pertama terbaca
  const locked = useRef(false);

  const order =
    scan.kind === "found"
      ? orders.find((o) => o.id === scan.orderId)
      : undefined;

  const handleScanned = ({ data }: BarcodeScanningResult) => {
    if (locked.current) return;
    locked.current = true;
    setMessage("");
    const id = parsePickupPayload(data);
    if (!id) return setScan({ kind: "invalid" });
    const found = orders.find((o) => o.id === id);
    setScan(
      found
        ? { kind: "found", orderId: found.id }
        : { kind: "notfound", text: "QR ini" },
    );
  };

  // Cadangan kalau kamera tidak bisa dipakai: ketik kode pendek "KP-3F9A2C"
  const searchManual = () => {
    const code = manualCode.trim().toUpperCase();
    if (code === "") return;
    locked.current = true;
    setMessage("");
    const normalized = code.startsWith("KP-") ? code : `KP-${code}`;
    const found = orders.find((o) => o.code === normalized);
    setScan(
      found
        ? { kind: "found", orderId: found.id }
        : { kind: "notfound", text: normalized },
    );
  };

  const scanAgain = () => {
    setScan({ kind: "idle" });
    setMessage("");
    setManualCode("");
    locked.current = false;
  };

  const confirmPickup = async () => {
    if (!order) return;
    setBusy(true);
    setMessage("");
    try {
      await setStatus(order.id, "selesai");
      setMessage(
        `Pesanan ${order.code} ditandai sudah ${order.fulfillment === "antar" ? "sampai" : "diambil"}.`,
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Gagal mengubah status.");
    } finally {
      setBusy(false);
    }
  };

  const card = {
    backgroundColor: c.surface,
    boxShadow: c.shadow,
    borderWidth: 1,
    borderColor: c.border,
    overflow: "hidden" as const,
  };

  // ---------- Bukan admin ----------
  if (!isAdmin) {
    return (
      <View style={styles.center}>
        <GlassBackground />
        <Ionicons name="lock-closed-outline" size={44} color={c.muted} />
        <Text style={[styles.title, { color: c.text, marginTop: 10 }]}>
          Khusus admin
        </Text>
        <Pressable onPress={() => router.back()} style={{ padding: 12 }}>
          <Text style={[styles.link, { color: c.primary }]}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  // ---------- Area kamera (atau permintaan izin) ----------
  const renderCamera = () => {
    if (!permission) {
      return (
        <View
          style={[
            styles.cameraBox,
            styles.centerBox,
            { backgroundColor: "#111827" },
          ]}
        >
          <ActivityIndicator color="#FFFFFF" />
        </View>
      );
    }
    if (!permission.granted) {
      return (
        <View
          style={[
            styles.cameraBox,
            styles.centerBox,
            { backgroundColor: "#111827" },
          ]}
        >
          <Ionicons name="camera-outline" size={40} color="#FFFFFF" />
          <Text style={styles.cameraText}>
            Izinkan kamera untuk memindai QR pelanggan.
          </Text>
          <Pressable
            style={[styles.smallButton, { backgroundColor: "#FFFFFF" }]}
            onPress={requestPermission}
          >
            <Text style={{ fontWeight: "800", color: "#111827" }}>
              Izinkan Kamera
            </Text>
          </Pressable>
          {!permission.canAskAgain ? (
            <Text style={[styles.cameraText, { color: "#FCA5A5" }]}>
              Izin ditolak permanen. Aktifkan lewat Pengaturan HP.
            </Text>
          ) : null}
        </View>
      );
    }
    return (
      <View style={styles.cameraBox}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={scan.kind === "idle" ? handleScanned : undefined}
        />
        {/* Bingkai bidik */}
        <View style={styles.frame} pointerEvents="none" />
        <Text style={styles.cameraHint}>Arahkan ke QR di HP pelanggan</Text>
      </View>
    );
  };

  // ---------- Hasil scan ----------
  const renderResult = () => {
    if (scan.kind === "idle") return null;

    if (scan.kind === "invalid" || scan.kind === "notfound") {
      return (
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={[styles.notice, { backgroundColor: c.dangerSoft }]}>
            <Ionicons name="alert-circle" size={22} color={c.danger} />
            <Text style={[styles.noticeText, { color: c.danger }]}>
              {scan.kind === "invalid"
                ? "QR ini bukan QR pesanan KlikPrint."
                : `Pesanan untuk ${scan.text} tidak ditemukan.`}
            </Text>
          </View>
          <Pressable
            style={[styles.button, { backgroundColor: c.primary }]}
            onPress={scanAgain}
          >
            <Ionicons name="scan" size={18} color={c.onPrimary} />
            <Text style={[styles.buttonText, { color: c.onPrimary }]}>
              Scan Lagi
            </Text>
          </Pressable>
        </View>
      );
    }

    if (!order) return null;
    const status = getStatusStyle(order.status, c);
    const ready = order.status === "siap";
    const done = order.status === "selesai";
    const isAntar = order.fulfillment === "antar"; // FITUR PENGANTARAN

    return (
      <View style={[styles.card, card]}>
        <GlassFill />
        <View style={styles.orderTop}>
          <View style={[styles.statusIcon, { backgroundColor: status.bg }]}>
            <Ionicons name={status.icon} size={24} color={status.fg} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>
              {order.title}
            </Text>
            <Text style={[styles.meta, { color: c.muted }]}>
              {order.code} · {order.customerName ?? "Pelanggan"}
            </Text>
          </View>
        </View>

        <View style={styles.row}>
          <Text style={[styles.meta, { color: c.muted }]}>Status</Text>
          <Text
            style={[
              styles.statusChip,
              { backgroundColor: status.bg, color: status.fg },
            ]}
          >
            {" "}
            {status.label}{" "}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={[styles.meta, { color: c.muted }]}>Layanan</Text>
          <Text style={[styles.value, { color: c.text }]}>
            {order.serviceName ?? "Cetak"} · {order.sheets ?? 1} lembar
          </Text>
        </View>
        {order.printOptions ? (
          <View style={styles.row}>
            <Text style={[styles.meta, { color: c.muted }]}>Opsi</Text>
            <Text style={[styles.value, { color: c.text }]}>
              {order.printOptions}
            </Text>
          </View>
        ) : null}
        <View style={styles.row}>
          <Text style={[styles.meta, { color: c.muted }]}>Total cetak</Text>
          <Text style={[styles.value, { color: c.primary, fontSize: 17 }]}>
            {formatRupiah(order.total)}
          </Text>
        </View>
        {/* FITUR PENGANTARAN: kurir tahu ongkir sudah lunas atau harus ditagih tunai */}
        <View style={styles.row}>
          <Text style={[styles.meta, { color: c.muted }]}>Pengambilan</Text>
          <Text style={[styles.value, { color: c.text }]}>
            {FULFILLMENT_LABEL[order.fulfillment ?? "ambil"]}
          </Text>
        </View>
        {isAntar ? (
          <View style={styles.row}>
            <Text style={[styles.meta, { color: c.muted }]}>Ongkir</Text>
            <Text
              style={[
                styles.value,
                {
                  color:
                    order.deliveryPayStatus === "lunas" ? c.success : c.warning,
                },
              ]}
            >
              {formatRupiah(order.deliveryFee ?? 0)} ·{" "}
              {order.deliveryPayStatus === "lunas"
                ? "Lunas"
                : order.deliveryPayMethod === "tunai"
                  ? "Tagih tunai"
                  : `${DELIVERY_PAY_METHOD_LABEL[order.deliveryPayMethod ?? "qris"]} ${PAYMENT_STATUS_LABEL[order.deliveryPayStatus ?? "belum_bayar"].toLowerCase()}`}
            </Text>
          </View>
        ) : null}

        {ready ? (
          <Pressable
            style={[
              styles.button,
              { backgroundColor: c.success },
              busy && { opacity: 0.6 },
            ]}
            onPress={confirmPickup}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons
                  name={isAntar ? "bicycle" : "bag-check"}
                  size={18}
                  color="#FFFFFF"
                />
                <Text style={[styles.buttonText, { color: "#FFFFFF" }]}>
                  {isAntar
                    ? "Konfirmasi Sudah Sampai"
                    : "Konfirmasi Sudah Diambil"}
                </Text>
              </>
            )}
          </Pressable>
        ) : (
          <Text
            style={[
              styles.meta,
              {
                color: done ? c.success : c.warning,
                marginTop: 10,
                textAlign: "center",
              },
            ]}
          >
            {done
              ? `Pesanan ini sudah ${isAntar ? "sampai" : "diambil"}.`
              : order.status === "dibatalkan"
                ? "Pesanan ini dibatalkan."
                : `Pesanan belum siap ${isAntar ? "diantar" : "diambil"}. Selesaikan cetakannya dulu.`}
          </Text>
        )}
        {message ? (
          <Text
            style={[
              styles.meta,
              { color: c.info, marginTop: 10, textAlign: "center" },
            ]}
          >
            {message}
          </Text>
        ) : null}

        <View style={styles.actionRow}>
          <Pressable
            style={[styles.outlineButton, { borderColor: c.border }]}
            onPress={() =>
              router.push({
                pathname: "/orders/[id]",
                params: { id: order.id },
              })
            }
          >
            <Text style={[styles.link, { color: c.primary }]}>
              Lihat Detail
            </Text>
          </Pressable>
          <Pressable
            style={[styles.outlineButton, { borderColor: c.border }]}
            onPress={scanAgain}
          >
            <Text style={[styles.link, { color: c.primary }]}>Scan Lagi</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <GlassBackground />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {scan.kind === "idle" ? renderCamera() : null}
        {renderResult()}

        {/* Cadangan: ketik kode pesanan */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <Text style={[styles.cardTitle, { color: c.text }]}>
            Atau ketik kode pesanan
          </Text>
          <View style={styles.inputRow}>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: c.surfaceAlt,
                  color: c.text,
                  borderColor: c.border,
                },
              ]}
              placeholder="KP-3F9A2C"
              placeholderTextColor={c.muted}
              autoCapitalize="characters"
              value={manualCode}
              onChangeText={setManualCode}
              onSubmitEditing={searchManual}
            />
            <Pressable
              style={[styles.smallButton, { backgroundColor: c.primary }]}
              onPress={searchManual}
            >
              <Text style={{ fontWeight: "800", color: c.onPrimary }}>
                Cari
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  centerBox: {
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    gap: 12,
  },
  cameraBox: {
    height: 340,
    borderRadius: 22,
    overflow: "hidden",
    marginBottom: 14,
    backgroundColor: "#000000",
  },
  cameraText: { color: "#FFFFFF", fontSize: 14, textAlign: "center" },
  cameraHint: {
    position: "absolute",
    bottom: 14,
    alignSelf: "center",
    color: "#FFFFFF",
    fontWeight: "700",
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    overflow: "hidden",
  },
  frame: {
    position: "absolute",
    top: 70,
    alignSelf: "center",
    width: 200,
    height: 200,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    borderRadius: 24,
  },
  card: { borderRadius: 20, padding: 16, marginBottom: 14 },
  cardTitle: { fontSize: 15, fontWeight: "800", marginBottom: 10 },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 16,
    marginBottom: 12,
  },
  noticeText: { flex: 1, fontSize: 14, fontWeight: "700" },
  orderTop: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  statusIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 17, fontWeight: "800" },
  meta: { fontSize: 13 },
  value: { fontSize: 14, fontWeight: "700", flexShrink: 1, textAlign: "right" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
    gap: 12,
  },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: "hidden",
    fontSize: 12,
    fontWeight: "800",
  },
  button: {
    flexDirection: "row",
    gap: 8,
    padding: 15,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  buttonText: { fontWeight: "800", fontSize: 15 },
  actionRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  outlineButton: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
  },
  link: { fontWeight: "700" },
  inputRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    minWidth: 0,
  },
  smallButton: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
});
