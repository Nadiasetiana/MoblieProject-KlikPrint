// =====================================================================
// TAMPILAN ADMIN (dipakai di Home kalau akun ada di tabel "admins")
// Admin melihat SEMUA pesanan, siapa pemesannya, dan mengubah status:
// menunggu -> dicetak -> siap diambil -> selesai (atau dibatalkan)
// =====================================================================
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "../constants/authcontext";
import { useOrders } from "../constants/ordercontext";
import { getInitials, getPalette, getStatusStyle } from "../constants/palette";
import { useTheme } from "../constants/themecontext";
import {
  formatOrderTime,
  formatRupiah,
  getNextStatus,
  PAYMENT_STATUS_LABEL,
  type OrderStatus,
} from "../data/service";
import { formatDistance } from "../services/location"; // FITUR PENGANTARAN
import { GlassBackground, GlassFill } from "./Glass";
import { OrderListSkeleton } from "./Skeleton"; // FITUR SKELETON

type Filter = "semua" | OrderStatus;

const FILTERS: { key: Filter; label: string }[] = [
  { key: "semua", label: "Semua" },
  { key: "menunggu", label: "Menunggu" },
  { key: "dicetak", label: "Dicetak" },
  { key: "siap", label: "Siap" },
  { key: "selesai", label: "Selesai" },
  { key: "dibatalkan", label: "Batal" },
];

export default function AdminDashboard() {
  const router = useRouter();
  const { darkMode } = useTheme();
  const c = getPalette(darkMode);
  const { user, signOut } = useAuth();
  const { orders, loading, error, refresh, setStatus } = useOrders();

  const [filter, setFilter] = useState<Filter>("semua");
  const [busyId, setBusyId] = useState<string | null>(null); // pesanan yang sedang diubah
  const [actionError, setActionError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const displayName = user?.user_metadata?.full_name ?? user?.email ?? "Admin";
  const count = (s: OrderStatus) => orders.filter((o) => o.status === s).length;
  const needAction = count("menunggu") + count("dicetak") + count("siap");
  const shown =
    filter === "semua" ? orders : orders.filter((o) => o.status === filter);

  // Ubah status pesanan (hanya admin yang diizinkan oleh RLS di Supabase)
  const changeStatus = async (id: string, status: OrderStatus) => {
    setBusyId(id);
    setActionError("");
    try {
      await setStatus(id, status);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Gagal mengubah status.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const card = {
    backgroundColor: c.surface,
    boxShadow: c.shadow,
    borderWidth: 1,
    borderColor: c.border,
    overflow: "hidden" as const,
  };

  const stats: {
    key: OrderStatus;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
  }[] = [
    { key: "menunggu", label: "Menunggu", icon: "time" },
    { key: "dicetak", label: "Dicetak", icon: "print" },
    { key: "siap", label: "Siap", icon: "bag-check" },
    { key: "selesai", label: "Selesai", icon: "checkmark-done" },
  ];

  return (
    <View style={{ flex: 1 }}>
      <GlassBackground />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* ---------- HERO ADMIN ---------- */}
        <View style={[styles.hero, { backgroundColor: c.hero }]}>
          <View style={styles.bubble} />
          <View style={styles.heroTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {getInitials(String(displayName))}
              </Text>
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <View style={styles.roleRow}>
                <Text style={styles.heroHello} numberOfLines={1}>
                  {String(displayName).split(" ")[0]}
                </Text>
                <Text style={styles.roleBadge}>ADMIN</Text>
              </View>
              <Text
                style={[styles.heroEmail, { color: c.heroMuted }]}
                numberOfLines={1}
              >
                {user?.email}
              </Text>
            </View>
            {/* MODUL 6: Pusat Notifikasi */}
            <Pressable
              style={styles.iconButton}
              onPress={() => router.push("/notifications")}
              accessibilityLabel="Notifikasi"
            >
              <Ionicons
                name="notifications-outline"
                size={18}
                color="#FFFFFF"
              />
            </Pressable>
            {/* MODUL 6: Pengaturan (akun, notifikasi, tema) */}
            <Pressable
              style={styles.iconButton}
              onPress={() => router.push("/settings")}
              accessibilityLabel="Pengaturan"
            >
              <Ionicons name="settings-outline" size={18} color="#FFFFFF" />
            </Pressable>
            <Pressable
              style={styles.iconButton}
              onPress={signOut}
              accessibilityLabel="Keluar"
            >
              <Ionicons name="log-out-outline" size={19} color="#FFFFFF" />
            </Pressable>
          </View>
          <Text style={styles.heroTitle}>Dashboard Toko</Text>
          <Text style={[styles.heroSub, { color: c.heroMuted }]}>
            {needAction > 0
              ? `${needAction} pesanan perlu diproses`
              : "Semua pesanan sudah beres 🎉"}
          </Text>
          <View style={styles.heroActions}>
            {/* FITUR QR AMBIL: pindai QR pelanggan saat mengambil pesanan */}
            <Pressable
              style={styles.scanButton}
              onPress={() => router.push("/scan")}
              accessibilityLabel="Scan QR ambil pesanan"
            >
              <Ionicons name="qr-code-outline" size={18} color="#14213D" />
              <Text style={styles.scanText}>Scan QR Ambil</Text>
            </Pressable>
            {/* FITUR PENGATURAN TOKO: atur kecepatan cetak (perkiraan antrean) */}
            <Pressable
              style={[styles.scanButton, styles.shopButton]}
              onPress={() => router.push("/shop-settings")}
              accessibilityLabel="Pengaturan toko"
            >
              <Ionicons name="storefront-outline" size={18} color="#FFFFFF" />
              <Text style={[styles.scanText, { color: "#FFFFFF" }]}>
                Atur Toko
              </Text>
            </Pressable>
            {/* FITUR LAPORAN: pendapatan & layanan terlaris */}
            <Pressable
              style={[styles.scanButton, styles.shopButton]}
              onPress={() => router.push("/report")}
              accessibilityLabel="Laporan toko"
            >
              <Ionicons name="bar-chart-outline" size={18} color="#FFFFFF" />
              <Text style={[styles.scanText, { color: "#FFFFFF" }]}>
                Laporan
              </Text>
            </Pressable>
          </View>
        </View>

        {/* ---------- STATISTIK (bisa ditekan untuk filter) ---------- */}
        <View style={styles.statsGrid}>
          {stats.map((s) => {
            const st = getStatusStyle(s.key, c);
            const active = filter === s.key;
            return (
              <Pressable
                key={s.key}
                style={[
                  styles.statTile,
                  card,
                  active && { borderColor: st.fg, borderWidth: 1.5 },
                ]}
                onPress={() => setFilter(active ? "semua" : s.key)}
              >
                <GlassFill />
                <View style={[styles.statIcon, { backgroundColor: st.bg }]}>
                  <Ionicons name={s.icon} size={16} color={st.fg} />
                </View>
                <Text style={[styles.statValue, { color: c.text }]}>
                  {count(s.key)}
                </Text>
                <Text style={[styles.statLabel, { color: c.muted }]}>
                  {s.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* ---------- FILTER ---------- */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <Pressable
                key={f.key}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? c.primary : c.surface,
                    borderColor: active ? c.primary : c.border,
                  },
                ]}
                onPress={() => setFilter(f.key)}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? c.onPrimary : c.text },
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.section}>
          {actionError ? (
            <Text style={[styles.errorText, { color: c.danger }]}>
              {actionError}
            </Text>
          ) : null}
          {error ? (
            <Text style={[styles.errorText, { color: c.danger }]}>{error}</Text>
          ) : null}

          {/* FITUR SKELETON: kerangka kartu berkilau selama pesanan dimuat */}
          {loading ? (
            <OrderListSkeleton c={c} count={4} />
          ) : shown.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="file-tray-outline" size={40} color={c.muted} />
              <Text style={[styles.emptyText, { color: c.muted }]}>
                Belum ada pesanan di kategori ini.
              </Text>
            </View>
          ) : (
            shown.map((order) => {
              const st = getStatusStyle(order.status, c);
              const next = getNextStatus(order.status, order.fulfillment);
              const busy = busyId === order.id;
              const canCancel =
                order.status === "menunggu" || order.status === "dicetak";
              return (
                <Pressable
                  key={order.id}
                  style={[styles.orderCard, card]}
                  onPress={() =>
                    router.push({
                      pathname: "/orders/[id]",
                      params: { id: order.id },
                    })
                  }
                >
                  <GlassFill />
                  <View style={styles.orderHead}>
                    <Text style={[styles.orderCode, { color: c.muted }]}>
                      {/* FITUR ANTREAN: nomor antrean harian */}
                      {order.queueNo ? `#${order.queueNo} · ` : ""}
                      {order.code} · {formatOrderTime(order.createdAt)}
                    </Text>
                    <Text
                      style={[
                        styles.chip,
                        { backgroundColor: st.bg, color: st.fg },
                      ]}
                    >
                      {st.label}
                    </Text>
                  </View>
                  <Text
                    style={[styles.orderTitle, { color: c.text }]}
                    numberOfLines={1}
                  >
                    {order.title}
                  </Text>

                  {/* Siapa yang memesan */}
                  <View style={styles.customerRow}>
                    <Ionicons
                      name="person-circle-outline"
                      size={16}
                      color={c.muted}
                    />
                    <Text
                      style={[styles.customerText, { color: c.text }]}
                      numberOfLines={1}
                    >
                      {order.customerName ?? "Pelanggan"}
                      <Text style={{ color: c.muted }}>
                        {order.customerEmail
                          ? `  ·  ${order.customerEmail}`
                          : ""}
                      </Text>
                    </Text>
                  </View>
                  <Text style={[styles.meta, { color: c.muted }]}>
                    {order.serviceName ?? "Cetak"} · {order.sheets ?? 1} lembar
                    {order.attachment ? ` · ${order.attachment.name}` : ""}
                  </Text>
                  {/* FITUR OPSI CETAK: opsi yang dipilih pelanggan */}
                  {order.printOptions ? (
                    <Text style={[styles.meta, { color: c.text }]}>
                      {order.printOptions}
                    </Text>
                  ) : null}
                  {/* FITUR PENGANTARAN: pesanan yang harus diantar */}
                  {order.fulfillment === "antar" ? (
                    <View
                      style={[
                        styles.noteBox,
                        { backgroundColor: c.primarySoft },
                      ]}
                    >
                      <Ionicons
                        name="bicycle-outline"
                        size={14}
                        color={c.primary}
                      />
                      <Text
                        style={[styles.noteText, { color: c.text }]}
                        numberOfLines={2}
                      >
                        Antar
                        {order.deliveryDistanceKm != null
                          ? ` · ${formatDistance(order.deliveryDistanceKm)}`
                          : ""}
                        {` · ongkir ${formatRupiah(order.deliveryFee ?? 0)} (${order.deliveryPayMethod === "qris" ? "QRIS" : "tunai"}, ${PAYMENT_STATUS_LABEL[order.deliveryPayStatus ?? "belum_bayar"].toLowerCase()})`}
                        {order.deliveryAddress
                          ? ` · ${order.deliveryAddress}`
                          : ""}
                      </Text>
                    </View>
                  ) : null}
                  {/* FITUR CATATAN: pesan pelanggan untuk admin */}
                  {order.notes ? (
                    <View
                      style={[
                        styles.noteBox,
                        { backgroundColor: c.warningSoft },
                      ]}
                    >
                      <Ionicons
                        name="chatbox-ellipses-outline"
                        size={14}
                        color={c.warning}
                      />
                      <Text
                        style={[styles.noteText, { color: c.text }]}
                        numberOfLines={2}
                      >
                        {order.notes}
                      </Text>
                    </View>
                  ) : null}

                  <View style={styles.footer}>
                    <View>
                      <Text style={[styles.total, { color: c.text }]}>
                        {formatRupiah(order.total)}
                      </Text>
                      {/* FITUR PEMBAYARAN: status bayar */}
                      <Text
                        style={[
                          styles.payTag,
                          {
                            color:
                              order.paymentStatus === "lunas"
                                ? c.success
                                : order.paymentStatus === "menunggu_verifikasi"
                                  ? c.info
                                  : c.warning,
                          },
                        ]}
                      >
                        {order.paymentMethod === "transfer"
                          ? "Transfer · "
                          : order.fulfillment === "antar"
                            ? "Tunai ke kurir · "
                            : "Tunai · "}
                        {
                          PAYMENT_STATUS_LABEL[
                            order.paymentStatus ?? "belum_bayar"
                          ]
                        }
                      </Text>
                    </View>
                    <View style={styles.actions}>
                      {canCancel ? (
                        <Pressable
                          style={[
                            styles.smallButton,
                            { backgroundColor: c.dangerSoft },
                          ]}
                          onPress={() => changeStatus(order.id, "dibatalkan")}
                          disabled={busy}
                        >
                          <Text
                            style={[
                              styles.smallButtonText,
                              { color: c.danger },
                            ]}
                          >
                            Batalkan
                          </Text>
                        </Pressable>
                      ) : null}
                      {next ? (
                        <Pressable
                          style={[
                            styles.smallButton,
                            { backgroundColor: c.primary },
                            busy && { opacity: 0.6 },
                          ]}
                          onPress={() => changeStatus(order.id, next.next)}
                          disabled={busy}
                        >
                          {busy ? (
                            <ActivityIndicator
                              size="small"
                              color={c.onPrimary}
                            />
                          ) : (
                            <Text
                              style={[
                                styles.smallButtonText,
                                { color: c.onPrimary },
                              ]}
                            >
                              {next.label}
                            </Text>
                          )}
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                </Pressable>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  hero: {
    paddingTop: 56,
    paddingHorizontal: 20,
    paddingBottom: 28,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden",
  },
  bubble: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    top: -70,
    right: -60,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  heroTop: { flexDirection: "row", alignItems: "center" },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  avatarText: { color: "#FFFFFF", fontWeight: "800", fontSize: 16 },
  roleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  heroHello: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
    flexShrink: 1,
  },
  roleBadge: {
    color: "#14213D",
    backgroundColor: "#FCA311",
    fontSize: 10,
    fontWeight: "800",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: "hidden",
    letterSpacing: 0.5,
  },
  heroEmail: { fontSize: 12, marginTop: 2 },
  heroActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
    flexWrap: "wrap",
  },
  shopButton: { backgroundColor: "rgba(255,255,255,0.16)" },
  scanButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: "#FCA311",
  },
  scanText: { color: "#14213D", fontWeight: "800", fontSize: 14 },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    marginLeft: 8,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "800",
    marginTop: 22,
  },
  heroSub: { fontSize: 14, marginTop: 4 },
  statsGrid: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    marginTop: 16,
  },
  statTile: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 12,
    alignItems: "center",
  },
  statIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: { fontSize: 20, fontWeight: "800", marginTop: 6 },
  statLabel: { fontSize: 11, marginTop: 1 },
  filterRow: { gap: 8, paddingHorizontal: 16, paddingTop: 16 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterText: { fontSize: 13, fontWeight: "700" },
  section: { paddingHorizontal: 16, marginTop: 14 },
  errorText: { fontSize: 13, marginBottom: 10 },
  empty: { alignItems: "center", paddingVertical: 40, gap: 8 },
  emptyText: { fontSize: 14 },
  orderCard: { borderRadius: 20, padding: 14, marginBottom: 12 },
  orderHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  orderCode: { fontSize: 12, fontWeight: "600" },
  chip: {
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: "hidden",
  },
  orderTitle: { fontSize: 16, fontWeight: "800", marginTop: 8 },
  customerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },
  customerText: { fontSize: 13, fontWeight: "600", flex: 1 },
  meta: { fontSize: 12, marginTop: 4 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    gap: 8,
  },
  total: { fontSize: 16, fontWeight: "800" },
  payTag: { fontSize: 11, fontWeight: "700", marginTop: 2 },
  actions: {
    flexDirection: "row",
    gap: 8,
    flexShrink: 1,
    justifyContent: "flex-end",
    flexWrap: "wrap",
  },
  smallButton: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    minWidth: 80,
    alignItems: "center",
  },
  smallButtonText: { fontSize: 12, fontWeight: "800" },
  // FITUR CATATAN
  noteBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: 8,
    padding: 8,
    borderRadius: 10,
  },
  noteText: { flex: 1, fontSize: 12, fontWeight: "600" },
});
