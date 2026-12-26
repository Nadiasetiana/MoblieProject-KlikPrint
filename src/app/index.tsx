import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import AdminDashboard from "../components/AdminDashboard";
import { GlassBackground, GlassFill } from "../components/Glass";
import { OrderListSkeleton } from "../components/Skeleton"; // FITUR SKELETON
import { useAuth } from "../constants/authcontext";
import { useOrders } from "../constants/ordercontext";
import { getInitials, getPalette, getStatusStyle } from "../constants/palette";
import { styles } from "../constants/styles";
import { useTheme } from "../constants/themecontext";
// TYPE, INTERFACE, ARRAY OF OBJECTS, CONDITION ada di src/data/service.ts
import { formatRupiah, services } from "../data/service";
import { getNextHoliday, type Holiday } from "../services/api";
// FITUR JAM BUKA: penanda toko buka / tutup di header
import ShopStatusBanner, {
  useShopStatus,
} from "../components/ShopStatusBanner";

export default function Index() {
  const router = useRouter();
  const { darkMode } = useTheme();
  const c = getPalette(darkMode); // semua warna diambil dari design system
  const shopStatus = useShopStatus(); // FITUR JAM BUKA: status toko (diperbarui tiap menit)
  const {
    orders,
    loading: ordersLoading,
    error: ordersError,
    isAdmin,
  } = useOrders(); // pesanan dari Supabase
  const { user, signOut } = useAuth(); // data pengguna yang sedang login
  const [signingOut, setSigningOut] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false); // panel kode promo terbuka?
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Nama dari metadata saat daftar; kalau tidak ada, pakai email
  const displayName =
    user?.user_metadata?.full_name ?? user?.email ?? "Pelanggan";
  const firstName = String(displayName).split(" ")[0];

  // Ringkasan pesanan untuk kartu statistik
  const activeCount = orders.filter((o) =>
    ["menunggu", "dicetak", "siap"].includes(o.status),
  ).length;
  const doneCount = orders.filter((o) => o.status === "selesai").length;

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut(); // route guard otomatis mengarahkan ke halaman login
    setSigningOut(false);
  };

  // FITUR BARU: Libur Nasional Terdekat dari External API (Nager.Date)
  const [holiday, setHoliday] = useState<Holiday | null>(null);
  const [holidayLoading, setHolidayLoading] = useState(true);
  const [holidayError, setHolidayError] = useState("");

  const loadHoliday = (forceRefresh = false) => {
    setHolidayLoading(true);
    setHolidayError("");
    getNextHoliday(forceRefresh)
      .then((result) => setHoliday(result))
      .catch((err: Error) => setHolidayError(err.message))
      .finally(() => setHolidayLoading(false));
  };

  // useEffect: ambil jadwal libur sekali saat Home dibuka
  useEffect(() => {
    loadHoliday();
  }, []);

  // Daftar promo yang bisa dipakai di form Buat Pesanan
  // (Alert.alert tidak muncul di versi web, jadi promo ditampilkan sebagai panel)
  const promos = [
    { code: "HEMAT10", label: "Diskon 10% semua layanan" },
    { code: "MAHASISWA", label: "Diskon 20% khusus mahasiswa" },
  ];

  const copyPromo = async (code: string) => {
    await Clipboard.setStringAsync(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Gaya kartu kaca: transparan + garis tepi terang + bayangan lembut
  const cardShadow = {
    backgroundColor: c.surface,
    boxShadow: c.shadow,
    borderWidth: 1,
    borderColor: c.border,
    overflow: "hidden" as const,
  };

  // ADMIN: tampilan berbeda (lihat semua pesanan & ubah status)
  if (isAdmin) return <AdminDashboard />;

  return (
    <View style={styles.container}>
      <GlassBackground />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        {/* ---------- HERO ---------- */}
        <View style={[styles.hero, { backgroundColor: c.hero }]}>
          <View style={styles.heroBubbleBig} />
          <View style={styles.heroBubbleSmall} />

          {/* MODUL 4: pengguna yang sedang login + tombol keluar */}
          <View style={styles.heroTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {getInitials(String(displayName))}
              </Text>
            </View>
            <View style={styles.heroUser}>
              <Text style={styles.heroHello} numberOfLines={1}>
                Halo, {firstName} 👋
              </Text>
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
              onPress={handleSignOut}
              disabled={signingOut}
              accessibilityLabel="Keluar"
            >
              {signingOut ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="log-out-outline" size={19} color="#FFFFFF" />
              )}
            </Pressable>
          </View>

          <Text style={styles.heroTitle}>Mau cetak apa{"\n"}hari ini?</Text>
          {/* FITUR JAM BUKA */}
          <ShopStatusBanner status={shopStatus} c={c} variant="hero" />

          {/* TOMBOL UTAMA */}
          <Pressable
            style={styles.ctaButton}
            onPress={() => router.push("/orders/new")}
          >
            <Text style={[styles.ctaText, { color: "#14213D" }]}>
              Buat Pesanan Baru
            </Text>
            <View style={[styles.ctaArrow, { backgroundColor: "#14213D" }]}>
              <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </View>
          </Pressable>
        </View>

        {/* ---------- STATISTIK ---------- */}
        {/* Kartu ini menumpuk di atas header navy, jadi dibuat lebih pekat supaya angka tetap terbaca */}
        <View
          style={[
            styles.statsCard,
            cardShadow,
            {
              backgroundColor: c.dark
                ? "rgba(22,34,61,0.92)"
                : "rgba(255,251,243,0.92)",
            },
          ]}
        >
          <GlassFill />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: c.text }]}>
              {orders.length}
            </Text>
            <Text style={[styles.statLabel, { color: c.muted }]}>Total</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: c.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: c.warning }]}>
              {activeCount}
            </Text>
            <Text style={[styles.statLabel, { color: c.muted }]}>Diproses</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: c.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: c.success }]}>
              {doneCount}
            </Text>
            <Text style={[styles.statLabel, { color: c.muted }]}>Selesai</Text>
          </View>
        </View>

        {/* ---------- AKSI CEPAT ---------- */}
        <View style={styles.section}>
          <View style={styles.quickRow}>
            <Pressable
              style={[styles.quickTile, cardShadow]}
              onPress={() => router.push("/delivery")}
            >
              <GlassFill />
              <View style={[styles.quickIcon, { backgroundColor: c.infoSoft }]}>
                <Ionicons name="bicycle" size={22} color={c.info} />
              </View>
              <Text style={[styles.quickLabel, { color: c.text }]}>
                Cek{"\n"}Pengantaran
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.quickTile,
                cardShadow,
                promoOpen && { borderWidth: 1.5, borderColor: c.success },
              ]}
              onPress={() => setPromoOpen((prev) => !prev)}
            >
              <GlassFill />
              <View
                style={[styles.quickIcon, { backgroundColor: c.successSoft }]}
              >
                <Ionicons name="pricetag" size={20} color={c.success} />
              </View>
              <Text style={[styles.quickLabel, { color: c.text }]}>
                Kode{"\n"}Promo
              </Text>
            </Pressable>
            <Pressable
              style={[styles.quickTile, cardShadow]}
              onPress={() => router.push("/theme")}
            >
              <GlassFill />
              <View
                style={[styles.quickIcon, { backgroundColor: c.primarySoft }]}
              >
                <Ionicons name="color-palette" size={20} color={c.primary} />
              </View>
              <Text style={[styles.quickLabel, { color: c.text }]}>
                Tema{"\n"}Aplikasi
              </Text>
            </Pressable>
          </View>

          {/* Panel kode promo: muncul saat tombol "Kode Promo" ditekan */}
          {promoOpen ? (
            <View style={[styles.promoPanel, cardShadow]}>
              <GlassFill />
              {promos.map((promo) => (
                <View
                  key={promo.code}
                  style={[styles.promoRow, { borderColor: c.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.promoCode, { color: c.success }]}>
                      {promo.code}
                    </Text>
                    <Text style={[styles.bannerSub, { color: c.muted }]}>
                      {promo.label}
                    </Text>
                  </View>
                  <Pressable
                    style={[
                      styles.promoCopy,
                      { backgroundColor: c.successSoft },
                    ]}
                    onPress={() => copyPromo(promo.code)}
                  >
                    <Ionicons
                      name={
                        copiedCode === promo.code ? "checkmark" : "copy-outline"
                      }
                      size={14}
                      color={c.success}
                    />
                    <Text style={[styles.promoCopyText, { color: c.success }]}>
                      {copiedCode === promo.code ? "Tersalin" : "Salin"}
                    </Text>
                  </Pressable>
                </View>
              ))}
              <Text
                style={[styles.bannerSub, { color: c.muted, marginTop: 8 }]}
              >
                Tempel kodenya di kolom promo saat membuat pesanan.
              </Text>
            </View>
          ) : null}

          {/* FITUR BARU: Libur Nasional Terdekat */}
          <View style={[styles.banner, { backgroundColor: c.warningSoft }]}>
            <View style={[styles.bannerIcon, { backgroundColor: c.surface }]}>
              <Ionicons name="calendar" size={20} color={c.warning} />
            </View>
            <View style={styles.bannerBody}>
              <Text style={[styles.bannerLabel, { color: c.warning }]}>
                Toko tutup · libur nasional
              </Text>
              {holidayLoading ? (
                <ActivityIndicator
                  size="small"
                  color={c.warning}
                  style={{ alignSelf: "flex-start", marginTop: 4 }}
                />
              ) : holidayError ? (
                <Text style={[styles.bannerSub, { color: c.danger }]}>
                  {holidayError}
                </Text>
              ) : holiday ? (
                <>
                  <Text
                    style={[styles.bannerTitle, { color: c.text }]}
                    numberOfLines={1}
                  >
                    {holiday.name}
                  </Text>
                  <Text style={[styles.bannerSub, { color: c.muted }]}>
                    {holiday.date} ·{" "}
                    {holiday.daysLeft === 0
                      ? "hari ini"
                      : `${holiday.daysLeft} hari lagi`}
                  </Text>
                </>
              ) : null}
            </View>
            <Pressable
              onPress={() => loadHoliday(true)}
              disabled={holidayLoading}
              hitSlop={10}
            >
              <Ionicons name="refresh" size={18} color={c.warning} />
            </Pressable>
          </View>
        </View>

        {/* ---------- LAYANAN ---------- */}
        <View style={[styles.section, styles.sectionHeader]}>
          <Text style={[styles.sectionTitle, { color: c.text }]}>
            Layanan Cetak
          </Text>
          <Text style={[styles.sectionHint, { color: c.muted }]}>Geser →</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.serviceList}
        >
          {services.map((service) => (
            <Pressable
              key={service.id}
              style={[styles.serviceCard, cardShadow]}
              onPress={() =>
                router.push({
                  pathname: "/orders/new",
                  params: { serviceId: service.id },
                })
              } // langsung pesan layanan ini
            >
              <GlassFill />
              <View
                style={[styles.serviceIcon, { backgroundColor: c.primarySoft }]}
              >
                <Ionicons name={service.icon} size={24} color={c.primary} />
              </View>
              {service.badge ? (
                <Text
                  style={[
                    styles.badge,
                    { backgroundColor: c.primary, color: c.onPrimary },
                  ]}
                >
                  {service.badge}
                </Text>
              ) : null}
              <Text style={[styles.serviceName, { color: c.text }]}>
                {service.name}
              </Text>
              <Text
                style={[styles.serviceDesc, { color: c.muted }]}
                numberOfLines={2}
              >
                {service.description}
              </Text>
              <Text style={[styles.servicePrice, { color: c.text }]}>
                {formatRupiah(service.price)}
                <Text style={[styles.serviceUnit, { color: c.muted }]}>
                  {" "}
                  /lembar
                </Text>
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* ---------- PESANAN ---------- */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: c.text }]}>
              Pesanan Terakhir
            </Text>
            <Text style={[styles.sectionHint, { color: c.muted }]}>
              {orders.length} pesanan
            </Text>
          </View>

          {/* FITUR SKELETON: kerangka kartu berkilau selama pesanan dimuat */}
          {ordersLoading ? <OrderListSkeleton c={c} count={3} /> : null}
          {ordersError ? (
            <Text style={[styles.bannerSub, { color: c.danger }]}>
              {ordersError}
            </Text>
          ) : null}
          {!ordersLoading && !ordersError && orders.length === 0 ? (
            <Text
              style={[
                styles.bannerSub,
                { color: c.muted, textAlign: "center", marginVertical: 16 },
              ]}
            >
              Belum ada pesanan. Tekan "Buat Pesanan Baru" untuk mulai mencetak.
            </Text>
          ) : null}
          {orders.map((order) => {
            const status = getStatusStyle(order.status, c);
            return (
              <Pressable
                key={order.id}
                style={[styles.orderCard, cardShadow]}
                onPress={() =>
                  router.push({
                    pathname: "/orders/[id]",
                    params: { id: order.id },
                  })
                }
              >
                <GlassFill />
                <View
                  style={[styles.orderIcon, { backgroundColor: status.bg }]}
                >
                  <Ionicons name={status.icon} size={20} color={status.fg} />
                </View>
                <View style={styles.orderBody}>
                  {/* numberOfLines={1}: judul panjang dipotong rapi dengan "..." */}
                  <Text
                    style={[styles.orderTitle, { color: c.text }]}
                    numberOfLines={1}
                  >
                    {order.title}
                  </Text>
                  <Text
                    style={[styles.orderMeta, { color: c.muted }]}
                    numberOfLines={1}
                  >
                    {order.code}
                    {order.serviceName ? ` · ${order.serviceName}` : ""}
                  </Text>
                </View>
                <View style={styles.orderRight}>
                  <Text style={[styles.orderPrice, { color: c.text }]}>
                    {formatRupiah(order.total)}
                  </Text>
                  <Text
                    style={[
                      styles.chip,
                      { backgroundColor: status.bg, color: status.fg },
                    ]}
                  >
                    {status.label}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
