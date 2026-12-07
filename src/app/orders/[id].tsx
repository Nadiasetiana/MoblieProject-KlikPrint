import { useState } from "react";
import { View, Text, Pressable, StyleSheet, Image, ScrollView, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard"; // MODUL 5: akses clipboard sistem (library lain)
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "../../constants/themecontext";
import { useOrders } from "../../constants/ordercontext";
import { getPalette, getStatusStyle } from "../../constants/palette";
import { GlassBackground, GlassFill } from "../../components/Glass";
import { formatRupiah, formatFileSize, getNextStatus, formatOrderTime, type OrderStatus } from "../../data/service";

// Urutan proses pesanan untuk pelacak status
const STEPS: { key: OrderStatus; label: string }[] = [
  { key: "menunggu", label: "Diterima" },
  { key: "dicetak", label: "Dicetak" },
  { key: "siap", label: "Siap" },
  { key: "selesai", label: "Diambil" },
];

export default function OrderDetailPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { darkMode } = useTheme();
  const c = getPalette(darkMode);
  const { orders, loading, isAdmin, setStatus } = useOrders(); // pesanan dari Supabase
  const order = orders.find((item) => item.id === id);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  // MODUL 5: salin kode pesanan ke clipboard HP, misalnya untuk dikirim ke admin lewat WhatsApp
  const copyOrderId = async () => {
    if (!order) return;
    await Clipboard.setStringAsync(order.code ?? order.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000); // label kembali normal setelah 2 detik
  };

  // ADMIN: ubah status pesanan
  const changeStatus = async (status: OrderStatus) => {
    if (!order) return;
    setBusy(true);
    setActionError("");
    try {
      await setStatus(order.id, status);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal mengubah status.");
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

  if (!order) {
    return (
      <View style={styles.empty}>
        <GlassBackground />
        {loading ? (
          <ActivityIndicator size="large" color={c.primary} />
        ) : (
          <>
            <Ionicons name="search" size={44} color={c.muted} />
            <Text style={[styles.emptyTitle, { color: c.text }]}>Pesanan tidak ditemukan</Text>
            <Pressable onPress={() => router.back()}>
              <Text style={[styles.link, { color: c.primary }]}>Kembali</Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }

  const status = getStatusStyle(order.status, c);
  const currentStep = STEPS.findIndex((s) => s.key === order.status);
  const subtotal = order.total + (order.discount ?? 0);
  const next = getNextStatus(order.status);
  const canCancel = order.status === "menunggu" || order.status === "dicetak";

  return (
    <View style={{ flex: 1 }}>
      <GlassBackground />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        {/* Stack.Screen di dalam halaman: judul header ikut kode pesanan */}
        <Stack.Screen options={{ title: `Pesanan ${order.code}` }} />

        {/* ---------- PELANGGAN: info saat pesanan siap ---------- */}
        {!isAdmin && order.status === "siap" ? (
          <View style={[styles.notice, { backgroundColor: c.successSoft }]}>
            <Ionicons name="bag-check" size={22} color={c.success} />
            <Text style={[styles.noticeText, { color: c.success }]}>
              Pesananmu siap diambil di Toko KlikPrint. Tunjukkan kode {order.code} ke kasir.
            </Text>
          </View>
        ) : null}

        {/* ---------- STATUS ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={styles.statusTop}>
            <View style={[styles.statusIcon, { backgroundColor: status.bg }]}>
              <Ionicons name={status.icon} size={26} color={status.fg} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>{order.title}</Text>
              <View style={styles.idRow}>
                <Text style={[styles.subtitle, { color: c.muted }]}>ID Pesanan: {order.code}</Text>
                <Pressable style={[styles.copyButton, { backgroundColor: c.primarySoft }]} onPress={copyOrderId}>
                  <Ionicons name={copied ? "checkmark" : "copy-outline"} size={13} color={c.primary} />
                  <Text style={[styles.copyText, { color: c.primary }]}>{copied ? "Tersalin" : "Salin"}</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Pelacak status: menunggu -> dicetak -> siap -> selesai */}
          {order.status === "dibatalkan" ? (
            <View style={[styles.notice, { backgroundColor: c.dangerSoft, marginTop: 16, marginBottom: 0 }]}>
              <Ionicons name="close-circle" size={20} color={c.danger} />
              <Text style={[styles.noticeText, { color: c.danger }]}>Pesanan ini dibatalkan.</Text>
            </View>
          ) : (
            <View style={styles.tracker}>
              {STEPS.map((step, index) => {
                const done = index <= currentStep;
                return (
                  <View key={step.key} style={styles.trackItem}>
                    <View style={styles.trackLineRow}>
                      <View style={[styles.trackLine, { backgroundColor: index === 0 ? "transparent" : done ? c.primary : c.border }]} />
                      <View style={[styles.trackDot, { backgroundColor: done ? c.primary : c.surfaceAlt, borderColor: done ? c.primary : c.border }]}>
                        {done ? <Ionicons name="checkmark" size={12} color={c.onPrimary} /> : null}
                      </View>
                      <View
                        style={[
                          styles.trackLine,
                          { backgroundColor: index === STEPS.length - 1 ? "transparent" : index < currentStep ? c.primary : c.border },
                        ]}
                      />
                    </View>
                    <Text style={[styles.trackLabel, { color: done ? c.text : c.muted }]}>{step.label}</Text>
                  </View>
                );
              })}
            </View>
          )}
          <Text style={[styles.statusChip, { backgroundColor: status.bg, color: status.fg }]}> Status: {status.label} </Text>
        </View>

        {/* ---------- ADMIN: pemesan + aksi ---------- */}
        {isAdmin ? (
          <View style={[styles.card, card]}>
            <GlassFill />
            <Text style={[styles.cardTitle, { color: c.text }]}>Pemesan</Text>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Nama</Text>
              <Text style={[styles.rowValue, { color: c.text }]} numberOfLines={1}>{order.customerName ?? "-"}</Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Email</Text>
              <Text style={[styles.rowValue, { color: c.text }]} numberOfLines={1}>{order.customerEmail ?? "-"}</Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Waktu pesan</Text>
              <Text style={[styles.rowValue, { color: c.text }]}>{formatOrderTime(order.createdAt)}</Text>
            </View>

            {actionError ? <Text style={[styles.errorText, { color: c.danger }]}>{actionError}</Text> : null}
            {next ? (
              <Pressable
                style={[styles.button, { backgroundColor: c.primary, marginTop: 12 }, busy && { opacity: 0.6 }]}
                onPress={() => changeStatus(next.next)}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator color={c.onPrimary} />
                ) : (
                  <>
                    <Ionicons name="arrow-forward-circle" size={18} color={c.onPrimary} />
                    <Text style={[styles.buttonText, { color: c.onPrimary }]}>{next.label}</Text>
                  </>
                )}
              </Pressable>
            ) : (
              <Text style={[styles.subtitle, { color: c.muted, marginTop: 10 }]}>Tidak ada aksi lagi untuk pesanan ini.</Text>
            )}
            {canCancel ? (
              <Pressable
                style={[styles.button, { backgroundColor: c.dangerSoft, marginTop: 8 }]}
                onPress={() => changeStatus("dibatalkan")}
                disabled={busy}
              >
                <Text style={[styles.buttonText, { color: c.danger }]}>Batalkan Pesanan</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* ---------- RINCIAN (gaya struk) ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <Text style={[styles.cardTitle, { color: c.text }]}>Rincian</Text>
          {order.serviceName ? (
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Layanan</Text>
              <Text style={[styles.rowValue, { color: c.text }]}>{order.serviceName} · {order.sheets} lembar</Text>
            </View>
          ) : null}
          {order.discount ? (
            <>
              <View style={styles.row}>
                <Text style={[styles.rowLabel, { color: c.muted }]}>Subtotal</Text>
                <Text style={[styles.rowValue, { color: c.text }]}>{formatRupiah(subtotal)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={[styles.rowLabel, { color: c.muted }]}>Promo {order.voucherCode}</Text>
                <Text style={[styles.rowValue, { color: c.danger }]}>-{formatRupiah(order.discount)}</Text>
              </View>
            </>
          ) : null}
          <View style={[styles.dashed, { borderColor: c.border }]} />
          <View style={styles.row}>
            <Text style={[styles.totalLabel, { color: c.text }]}>Total</Text>
            <Text style={[styles.total, { color: c.primary }]}>{formatRupiah(order.total)}</Text>
          </View>
        </View>

        {/* MODUL 5: file yang dilampirkan saat membuat pesanan */}
        {order.attachment ? (
          <View style={[styles.card, card]}>
            <GlassFill />
            <Text style={[styles.cardTitle, { color: c.text }]}>File yang dicetak</Text>
            {/* Pratinjau hanya ada di HP pemesan (file aslinya tersimpan di HP itu) */}
            {order.attachment.uri && order.attachment.mimeType?.startsWith("image/") ? (
              <Image source={{ uri: order.attachment.uri }} style={[styles.preview, { backgroundColor: c.surfaceAlt }]} resizeMode="contain" />
            ) : null}
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Nama</Text>
              <Text style={[styles.rowValue, { color: c.text }]} numberOfLines={1}>{order.attachment.name}</Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Ukuran</Text>
              <Text style={[styles.rowValue, { color: c.text }]}>{formatFileSize(order.attachment.size)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Tipe</Text>
              <Text style={[styles.rowValue, { color: c.text }]} numberOfLines={1}>{order.attachment.mimeType ?? "-"}</Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Sumber</Text>
              <Text style={[styles.rowValue, { color: c.text }]}>{order.attachment.source}</Text>
            </View>
          </View>
        ) : null}

        <Pressable style={[styles.button, { backgroundColor: c.primary }]} onPress={() => router.replace("/")}>
          <Ionicons name="home" size={18} color={c.onPrimary} />
          <Text style={[styles.buttonText, { color: c.onPrimary }]}>Kembali ke Home</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
          <Text style={[styles.link, { color: c.primary }]}>Kembali ke Pesanan</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 16, paddingBottom: 32 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 },
  emptyTitle: { fontSize: 18, fontWeight: "800" },
  notice: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 16, marginBottom: 14 },
  noticeText: { flex: 1, fontSize: 14, fontWeight: "700", lineHeight: 20 },
  card: { borderRadius: 20, padding: 16, marginBottom: 14 },
  statusTop: { flexDirection: "row", alignItems: "center" },
  statusIcon: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontWeight: "800" },
  idRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4, flexWrap: "wrap" },
  subtitle: { fontSize: 13 },
  copyButton: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  copyText: { fontSize: 12, fontWeight: "700" },
  tracker: { flexDirection: "row", marginTop: 20 },
  trackItem: { flex: 1, alignItems: "center" },
  trackLineRow: { flexDirection: "row", alignItems: "center", width: "100%" },
  trackLine: { flex: 1, height: 3, borderRadius: 2 },
  trackDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  trackLabel: { fontSize: 12, fontWeight: "700", marginTop: 6 },
  statusChip: {
    alignSelf: "flex-start",
    marginTop: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    overflow: "hidden",
    fontSize: 12,
    fontWeight: "800",
  },
  cardTitle: { fontSize: 15, fontWeight: "800", marginBottom: 8 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6, gap: 12 },
  rowLabel: { fontSize: 14 },
  rowValue: { fontSize: 14, fontWeight: "600", flexShrink: 1, textAlign: "right" },
  dashed: { borderTopWidth: 1, borderStyle: "dashed", marginVertical: 8 },
  totalLabel: { fontSize: 15, fontWeight: "800" },
  total: { fontSize: 20, fontWeight: "800" },
  preview: { width: "100%", height: 180, borderRadius: 14, marginBottom: 8 },
  errorText: { fontSize: 13, marginTop: 8 },
  button: { flexDirection: "row", gap: 8, padding: 15, borderRadius: 16, alignItems: "center", justifyContent: "center", marginTop: 4 },
  buttonText: { fontWeight: "800", fontSize: 15 },
  secondaryButton: { padding: 14, alignItems: "center" },
  link: { fontWeight: "700" },
});
