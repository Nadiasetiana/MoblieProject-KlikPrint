// =====================================================================
// FITUR: LAPORAN TOKO (khusus admin)
// Ringkasan pendapatan & pesanan per periode, grafik batang per hari,
// layanan terlaris, opsi cetak terpopuler, dan jam tersibuk.
// Angka dihitung dari pesanan di Supabase (lihat src/data/report.ts).
// =====================================================================
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { GlassBackground, GlassFill } from "../components/Glass";
import { Stars } from "../components/RatingCard"; // FITUR RATING
import { useOrders } from "../constants/ordercontext";
import { getPalette } from "../constants/palette";
import { useTheme } from "../constants/themecontext";
import {
  buildReport,
  PERIODS,
  periodStart,
  type PeriodKey,
} from "../data/report";
import { formatRupiah } from "../data/service";

// 1500000 -> "1,5 jt", 25000 -> "25 rb" (untuk label grafik yang sempit)
const shortRupiah = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`
    : n >= 1000
      ? `${Math.round(n / 1000)} rb`
      : `${n}`;

export default function ReportPage() {
  const router = useRouter();
  const { darkMode } = useTheme();
  const c = getPalette(darkMode);
  const { orders, isAdmin, refresh } = useOrders();
  const [period, setPeriod] = useState<PeriodKey>("7d");
  const [refreshing, setRefreshing] = useState(false);

  // useMemo: laporan dihitung ulang hanya saat pesanan / periode berubah
  const report = useMemo(() => buildReport(orders, period), [orders, period]);
  const periodLabel = PERIODS.find((p) => p.key === period)?.label ?? "";
  // FITUR RATING: rata-rata bintang & ulasan terbaru pada periode terpilih
  const ratings = useMemo(() => {
    const start = periodStart(period);
    const rated = orders
      .filter((o) => o.rating && o.ratedAt && new Date(o.ratedAt) >= start)
      .sort((a, b) => (b.ratedAt ?? "").localeCompare(a.ratedAt ?? ""));
    const avg = rated.length
      ? rated.reduce((sum, o) => sum + (o.rating ?? 0), 0) / rated.length
      : 0;
    return {
      count: rated.length,
      avg,
      latest: rated.filter((o) => o.review).slice(0, 3),
    };
  }, [orders, period]);
  const maxDay = Math.max(1, ...report.days.map((d) => d.revenue));
  const maxService = Math.max(1, ...report.services.map((s) => s.count));
  // Kalau hari banyak (30 hari), label tanggal ditampilkan selang-seling
  const labelEvery =
    report.days.length > 14 ? 5 : report.days.length > 7 ? 2 : 1;

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  // Bagikan ringkasan sebagai teks (WhatsApp, catatan, dll.) tanpa library tambahan
  const shareReport = () => {
    const lines = [
      `Laporan KlikPrint · ${periodLabel}`,
      `Pendapatan: ${formatRupiah(report.revenue)}`,
      `Belum dibayar: ${formatRupiah(report.unpaid)}`,
      `Pesanan: ${report.totalOrders} (selesai ${report.doneOrders}, aktif ${report.activeOrders}, batal ${report.cancelledOrders})`,
      `Rata-rata per pesanan: ${formatRupiah(report.averageOrder)}`,
      `Total lembar: ${report.totalSheets}`,
      report.services.length
        ? `Layanan terlaris: ${report.services.map((s) => `${s.name} (${s.count})`).join(", ")}`
        : "",
    ].filter(Boolean);
    Share.share({ message: lines.join("\n") }).catch(() => {});
  };

  const card = {
    backgroundColor: c.surface,
    boxShadow: c.shadow,
    borderWidth: 1,
    borderColor: c.border,
    overflow: "hidden" as const,
  };

  if (!isAdmin) {
    return (
      <View style={styles.center}>
        <GlassBackground />
        <Ionicons name="lock-closed-outline" size={44} color={c.muted} />
        <Text style={[styles.cardTitle, { color: c.text, marginTop: 10 }]}>
          Khusus admin
        </Text>
        <Pressable onPress={() => router.back()} style={{ padding: 12 }}>
          <Text style={{ color: c.primary, fontWeight: "700" }}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  const stats = [
    {
      label: "Pesanan",
      value: String(report.totalOrders),
      icon: "receipt-outline" as const,
      color: c.primary,
    },
    {
      label: "Selesai",
      value: String(report.doneOrders),
      icon: "checkmark-done" as const,
      color: c.success,
    },
    {
      label: "Aktif",
      value: String(report.activeOrders),
      icon: "time-outline" as const,
      color: c.warning,
    },
    {
      label: "Batal",
      value: String(report.cancelledOrders),
      icon: "close-circle-outline" as const,
      color: c.danger,
    },
  ];

  return (
    <View style={{ flex: 1 }}>
      <GlassBackground />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* ---------- PILIH PERIODE ---------- */}
        <View style={styles.periodRow}>
          {PERIODS.map((p) => {
            const active = p.key === period;
            return (
              <Pressable
                key={p.key}
                onPress={() => setPeriod(p.key)}
                style={[
                  styles.periodChip,
                  {
                    backgroundColor: active ? c.primary : c.surface,
                    borderColor: active ? c.primary : c.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.periodText,
                    { color: active ? c.onPrimary : c.text },
                  ]}
                >
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* ---------- PENDAPATAN ---------- */}
        <View style={[styles.revenueCard, { backgroundColor: c.hero }]}>
          <Text style={[styles.revenueLabel, { color: c.heroMuted }]}>
            Pendapatan · {periodLabel}
          </Text>
          <Text style={styles.revenueValue}>
            {formatRupiah(report.revenue)}
          </Text>
          <View style={styles.revenueRow}>
            <View>
              <Text style={[styles.revenueSmallLabel, { color: c.heroMuted }]}>
                Belum dibayar
              </Text>
              <Text style={styles.revenueSmall}>
                {formatRupiah(report.unpaid)}
              </Text>
            </View>
            <View>
              <Text style={[styles.revenueSmallLabel, { color: c.heroMuted }]}>
                Rata-rata / pesanan
              </Text>
              <Text style={styles.revenueSmall}>
                {formatRupiah(report.averageOrder)}
              </Text>
            </View>
            <View>
              <Text style={[styles.revenueSmallLabel, { color: c.heroMuted }]}>
                Total lembar
              </Text>
              <Text style={styles.revenueSmall}>{report.totalSheets}</Text>
            </View>
          </View>
        </View>

        {/* ---------- JUMLAH PESANAN ---------- */}
        <View style={styles.statsGrid}>
          {stats.map((s) => (
            <View key={s.label} style={[styles.statTile, card]}>
              <GlassFill />
              <Ionicons name={s.icon} size={18} color={s.color} />
              <Text style={[styles.statValue, { color: c.text }]}>
                {s.value}
              </Text>
              <Text style={[styles.statLabel, { color: c.muted }]}>
                {s.label}
              </Text>
            </View>
          ))}
        </View>

        {/* ---------- FITUR RATING: kepuasan pelanggan ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <Text style={[styles.cardTitle, { color: c.text }]}>
            Kepuasan pelanggan
          </Text>
          {ratings.count ? (
            <>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
              >
                <Text
                  style={{ fontSize: 34, fontWeight: "800", color: c.text }}
                >
                  {ratings.avg.toFixed(1).replace(".", ",")}
                </Text>
                <View>
                  <Stars value={Math.round(ratings.avg)} size={18} />
                  <Text style={{ color: c.muted, fontSize: 12, marginTop: 2 }}>
                    dari {ratings.count} ulasan
                  </Text>
                </View>
              </View>
              {ratings.latest.map((o) => (
                <View
                  key={o.id}
                  style={{
                    marginTop: 10,
                    borderTopWidth: 1,
                    borderColor: c.border,
                    paddingTop: 8,
                  }}
                >
                  <Text
                    style={{ color: c.text, fontStyle: "italic" }}
                    numberOfLines={2}
                  >
                    "{o.review}"
                  </Text>
                  <Text style={{ color: c.muted, fontSize: 12, marginTop: 2 }}>
                    {"★".repeat(o.rating ?? 0)} ·{" "}
                    {o.customerName ?? "Pelanggan"} · {o.code}
                  </Text>
                </View>
              ))}
            </>
          ) : (
            <Text style={{ color: c.muted }}>
              Belum ada ulasan pada periode ini.
            </Text>
          )}
        </View>

        {/* ---------- GRAFIK PENDAPATAN PER HARI ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <Text style={[styles.cardTitle, { color: c.text }]}>
            Pendapatan per hari
          </Text>
          {report.revenue === 0 ? (
            <Text style={[styles.empty, { color: c.muted }]}>
              Belum ada pendapatan di periode ini.
            </Text>
          ) : (
            <View style={styles.chart}>
              {report.days.map((d, i) => (
                <View key={d.label + i} style={styles.barCol}>
                  {report.days.length <= 7 && d.revenue > 0 ? (
                    <Text style={[styles.barValue, { color: c.muted }]}>
                      {shortRupiah(d.revenue)}
                    </Text>
                  ) : null}
                  <View
                    style={[styles.barTrack, { backgroundColor: c.surfaceAlt }]}
                  >
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: `${Math.max(d.revenue > 0 ? 4 : 0, (d.revenue / maxDay) * 100)}%`,
                          backgroundColor: c.primary,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.barLabel, { color: c.muted }]}>
                    {i % labelEvery === 0 || i === report.days.length - 1
                      ? d.label
                      : ""}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* ---------- LAYANAN TERLARIS ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <Text style={[styles.cardTitle, { color: c.text }]}>
            Layanan terlaris
          </Text>
          {report.services.length === 0 ? (
            <Text style={[styles.empty, { color: c.muted }]}>
              Belum ada pesanan.
            </Text>
          ) : (
            report.services.map((s, i) => (
              <View key={s.name} style={styles.rankRow}>
                <Text style={[styles.rankNo, { color: c.primary }]}>
                  {i + 1}
                </Text>
                <View style={{ flex: 1 }}>
                  <View style={styles.rankHead}>
                    <Text style={[styles.rankName, { color: c.text }]}>
                      {s.name}
                    </Text>
                    <Text style={[styles.rankMeta, { color: c.muted }]}>
                      {s.count} pesanan · {formatRupiah(s.revenue)}
                    </Text>
                  </View>
                  <View
                    style={[styles.hTrack, { backgroundColor: c.surfaceAlt }]}
                  >
                    <View
                      style={[
                        styles.hFill,
                        {
                          width: `${(s.count / maxService) * 100}%`,
                          backgroundColor: c.primary,
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>
            ))
          )}
        </View>

        {/* ---------- OPSI & JAM TERSIBUK ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <Text style={[styles.cardTitle, { color: c.text }]}>
            Opsi cetak terpopuler
          </Text>
          {report.options.length === 0 ? (
            <Text style={[styles.empty, { color: c.muted }]}>
              Belum ada data opsi cetak.
            </Text>
          ) : (
            <View style={styles.tagRow}>
              {report.options.map((o) => (
                <Text
                  key={o.name}
                  style={[
                    styles.tag,
                    { backgroundColor: c.primarySoft, color: c.primary },
                  ]}
                >
                  {o.name} · {o.count}
                </Text>
              ))}
            </View>
          )}

          <Text style={[styles.cardTitle, { color: c.text, marginTop: 16 }]}>
            Jam tersibuk
          </Text>
          {report.busiestHours.length === 0 ? (
            <Text style={[styles.empty, { color: c.muted }]}>
              Belum ada data.
            </Text>
          ) : (
            <View style={styles.tagRow}>
              {report.busiestHours.map((h) => (
                <Text
                  key={h.hour}
                  style={[
                    styles.tag,
                    { backgroundColor: c.warningSoft, color: c.warning },
                  ]}
                >
                  {String(h.hour).padStart(2, "0")}.00–
                  {String(h.hour + 1).padStart(2, "0")}.00 · {h.count} pesanan
                </Text>
              ))}
            </View>
          )}
        </View>

        <Pressable
          style={[styles.shareButton, { backgroundColor: c.primary }]}
          onPress={shareReport}
        >
          <Ionicons name="share-social-outline" size={18} color={c.onPrimary} />
          <Text style={[styles.shareText, { color: c.onPrimary }]}>
            Bagikan Ringkasan
          </Text>
        </Pressable>
        <Text style={[styles.footnote, { color: c.muted }]}>
          Pendapatan dihitung dari pesanan yang sudah lunas atau sudah diambil.
          Tarik ke bawah untuk memperbarui.
        </Text>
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
  periodRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
    flexWrap: "wrap",
  },
  periodChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  periodText: { fontSize: 13, fontWeight: "700" },
  revenueCard: { borderRadius: 22, padding: 18, marginBottom: 14 },
  revenueLabel: { fontSize: 13, fontWeight: "600" },
  revenueValue: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
    marginTop: 4,
  },
  revenueRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
    gap: 8,
  },
  revenueSmallLabel: { fontSize: 11 },
  revenueSmall: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
    marginTop: 2,
  },
  statsGrid: { flexDirection: "row", gap: 10, marginBottom: 14 },
  statTile: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 12,
    alignItems: "center",
  },
  statValue: { fontSize: 20, fontWeight: "800", marginTop: 4 },
  statLabel: { fontSize: 11, marginTop: 1 },
  card: { borderRadius: 20, padding: 16, marginBottom: 14 },
  cardTitle: { fontSize: 15, fontWeight: "800", marginBottom: 10 },
  empty: { fontSize: 13, textAlign: "center", paddingVertical: 12 },
  chart: { flexDirection: "row", alignItems: "flex-end", height: 170, gap: 3 },
  barCol: {
    flex: 1,
    alignItems: "center",
    height: "100%",
    justifyContent: "flex-end",
  },
  barValue: { fontSize: 9, marginBottom: 2 },
  barTrack: {
    width: "100%",
    flex: 1,
    maxHeight: 130,
    borderRadius: 6,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFill: { width: "100%", borderRadius: 6 },
  barLabel: { fontSize: 9, marginTop: 4, height: 12 },
  rankRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
  },
  rankNo: { fontSize: 16, fontWeight: "800", width: 18, textAlign: "center" },
  rankHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 6,
  },
  rankName: { fontSize: 14, fontWeight: "700" },
  rankMeta: { fontSize: 12 },
  hTrack: { height: 8, borderRadius: 4, overflow: "hidden" },
  hFill: { height: "100%", borderRadius: 4 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: {
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    overflow: "hidden",
  },
  shareButton: {
    flexDirection: "row",
    gap: 8,
    padding: 15,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  shareText: { fontWeight: "800", fontSize: 15 },
  footnote: {
    fontSize: 12,
    textAlign: "center",
    marginTop: 10,
    lineHeight: 17,
  },
});
