import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from "react-native";
import { GlassBackground, GlassFill } from "../components/Glass";
import { getPalette } from "../constants/palette";
import { useTheme } from "../constants/themecontext";
import { formatRupiah } from "../data/service";
import {
  checkDelivery,
  getCities,
  getProvinces,
  type City,
  type DeliveryInfo,
  type Province,
} from "../services/api";
// MODUL 5: akses GPS perangkat
import * as Location from "expo-location";
import {
  STORE_LOCATION,
  formatDistance,
  getShippingByDistance,
  type DistanceShipping,
} from "../services/location";
// FITUR PENGANTARAN: lokasi toko, tarif, dan jadwal kurir diatur admin
import {
  DEFAULT_SHOP_SETTINGS,
  deliveryUnavailableMessage,
  fetchShopSettings,
  isDeliveryAvailableToday,
  toDeliveryRates,
  type ShopSettings,
} from "../services/shopSettingsApi";

// FITUR BARU: Cek Area Pengantaran (data provinsi & kota dari External API)
export default function DeliveryPage() {
  const router = useRouter();
  const { darkMode } = useTheme();

  const [provinces, setProvinces] = useState<Province[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [selectedProvince, setSelectedProvince] = useState<Province | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [checkingCity, setCheckingCity] = useState<string | null>(null);
  const [result, setResult] = useState<DeliveryInfo | null>(null);
  const [resultError, setResultError] = useState("");
  const scrollRef = useRef<ScrollViewInstance>(null);

  // ---------- MODUL 5: LOKASI GPS ----------
  const [location, setLocation] = useState<Location.LocationObject | null>(
    null,
  ); // null = belum diambil
  const [address, setAddress] = useState(""); // nama daerah hasil reverse geocode
  const [gpsShipping, setGpsShipping] = useState<DistanceShipping | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState("");
  // FITUR PENGANTARAN: pengaturan toko terbaru (tarif & jadwal kurir)
  const [shop, setShop] = useState<ShopSettings>(DEFAULT_SHOP_SETTINGS);
  useEffect(() => {
    fetchShopSettings()
      .then(setShop)
      .catch(() => {});
  }, []);
  const courierToday = isDeliveryAvailableToday(shop);
  // Khusus area Malang: jarak terjangkau DAN nama daerah memuat "Malang" (kalau nama daerah terbaca)
  const inMalang = address === "" || /malang/i.test(address);
  const deliverableHere = !!gpsShipping?.deliverable && inMalang;

  const getMyLocation = async () => {
    setGpsLoading(true);
    setGpsError("");
    try {
      // 1. Minta izin lokasi (foreground = saat aplikasi sedang dibuka)
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setGpsError("Izin lokasi ditolak. Pilih kota secara manual di bawah.");
        return;
      }

      // 2. Ambil posisi sekarang -> LocationObject { coords: { latitude, longitude, accuracy } }
      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocation(current);

      // 3. Hitung jarak ke toko dan ongkir
      setGpsShipping(
        getShippingByDistance(
          current.coords.latitude,
          current.coords.longitude,
          toDeliveryRates(shop),
        ),
      );

      // 4. Ubah koordinat jadi nama daerah (tidak tersedia di web, jadi boleh gagal)
      try {
        const [place] = await Location.reverseGeocodeAsync(current.coords);
        if (place)
          setAddress(
            [place.district, place.city ?? place.subregion, place.region]
              .filter(Boolean)
              .join(", "),
          );
      } catch {
        setAddress("");
      }
    } catch {
      setGpsError(
        "Gagal mengambil lokasi. Pastikan GPS/Location Services menyala.",
      );
    } finally {
      setGpsLoading(false);
    }
  };

  // CUSTOM ASYNC FUNCTION: ambil daftar provinsi (async/await + try/catch)
  const loadProvinces = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getProvinces();
      setProvinces(data);
    } catch {
      setError("Gagal memuat provinsi. Periksa koneksi internet kamu.");
    } finally {
      setLoading(false);
    }
  };

  // useEffect: ambil provinsi sekali saat halaman pertama dibuka
  useEffect(() => {
    loadProvinces();
  }, []);

  // CUSTOM ASYNC FUNCTION: ambil kota sesuai provinsi yang dipilih
  const handleSelectProvince = async (province: Province) => {
    setSelectedProvince(province);
    setCities([]);
    setResult(null);
    setResultError("");
    setLoading(true);
    setError("");
    try {
      const data = await getCities(province.id);
      setCities(data);
    } catch {
      setError("Gagal memuat kota. Coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  // Cek pengantaran: Promise dipakai dengan .then() / .catch() / .finally()
  const handleSelectCity = (city: City) => {
    setCheckingCity(city.id);
    setResult(null);
    setResultError("");
    checkDelivery(city)
      .then((info) => setResult(info)) // dari resolve()
      .catch((err: Error) => setResultError(err.message)) // dari reject()
      .finally(() => {
        setCheckingCity(null);
        scrollRef.current?.scrollTo({ y: 0, animated: true }); // naik ke atas agar hasil terlihat
      });
  };

  const backToProvinces = () => {
    setSelectedProvince(null);
    setCities([]);
    setResult(null);
    setResultError("");
    setError("");
  };

  const c = getPalette(darkMode);
  // Gaya kartu kaca: transparan + garis tepi terang + bayangan lembut
  const card = {
    backgroundColor: c.surface,
    boxShadow: c.shadow,
    borderWidth: 1,
    borderColor: c.border,
    overflow: "hidden" as const,
  };

  const list: (Province | City)[] = selectedProvince ? cities : provinces;

  return (
    <View style={{ flex: 1 }}>
      <GlassBackground />
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
      >
        {/* ---------- MODUL 5: CEK LEWAT GPS ---------- */}
        <View style={[styles.gpsCard, { backgroundColor: c.hero }]}>
          <View style={styles.bubble} />
          <View style={styles.gpsTop}>
            <View style={styles.gpsIcon}>
              <Ionicons name="navigate" size={22} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.gpsTitle}>Pakai Lokasi Saya</Text>
              <Text style={[styles.gpsSub, { color: c.heroMuted }]}>
                Hitung jarak dari {STORE_LOCATION.name} dan ongkir kurir toko
                secara otomatis. Khusus area Malang.
              </Text>
              <Text
                style={[styles.gpsSub, { color: c.heroMuted }]}
                numberOfLines={2}
              >
                📍 {shop.storeAddress}
              </Text>
              <Text
                style={[
                  styles.gpsSub,
                  {
                    color: courierToday ? "#86EFAC" : "#FCA5A5",
                    fontWeight: "700",
                  },
                ]}
              >
                {courierToday
                  ? "● Kurir tersedia hari ini"
                  : `● ${deliveryUnavailableMessage(shop)}`}
              </Text>
            </View>
          </View>

          <Pressable
            style={[styles.gpsButton, gpsLoading && { opacity: 0.7 }]}
            onPress={getMyLocation}
            disabled={gpsLoading}
          >
            {gpsLoading ? (
              <ActivityIndicator size="small" color="#14213D" />
            ) : (
              <>
                <Ionicons name="locate" size={18} color="#14213D" />
                <Text style={styles.gpsButtonText}>
                  {location ? "Perbarui Lokasi" : "Ambil Lokasi (GPS)"}
                </Text>
              </>
            )}
          </Pressable>
          {gpsError ? (
            <View
              style={[
                styles.alert,
                { backgroundColor: "rgba(248,113,113,0.18)" },
              ]}
            >
              <Ionicons name="alert-circle" size={16} color="#FCA5A5" />
              <Text style={styles.alertText}>{gpsError}</Text>
            </View>
          ) : null}

          {/* Conditional rendering: location masih null saat halaman pertama dibuka */}
          {location && gpsShipping ? (
            <View style={styles.gpsResult}>
              {address ? <Text style={styles.address}>{address}</Text> : null}
              <View style={styles.metricRow}>
                <View style={styles.metric}>
                  <Text style={styles.metricValue}>
                    {formatDistance(gpsShipping.distanceKm)}
                  </Text>
                  <Text style={[styles.metricLabel, { color: c.heroMuted }]}>
                    Jarak ke toko
                  </Text>
                </View>
                <View style={styles.metric}>
                  <Text style={styles.metricValue}>
                    {deliverableHere ? formatRupiah(gpsShipping.cost) : "-"}
                  </Text>
                  <Text style={[styles.metricLabel, { color: c.heroMuted }]}>
                    Ongkir
                  </Text>
                </View>
                <View style={styles.metric}>
                  <Text style={styles.metricValue}>{gpsShipping.estimate}</Text>
                  <Text style={[styles.metricLabel, { color: c.heroMuted }]}>
                    Estimasi
                  </Text>
                </View>
              </View>
              <Text style={[styles.coords, { color: c.heroMuted }]}>
                Latitude: {location.coords.latitude.toFixed(6)} · Longitude:{" "}
                {location.coords.longitude.toFixed(6)} · Akurasi: ±
                {Math.round(location.coords.accuracy ?? 0)} m
              </Text>
              <Text
                style={[
                  styles.verdict,
                  { color: deliverableHere ? "#86EFAC" : "#FCA5A5" },
                ]}
              >
                {deliverableHere
                  ? "✓ Bisa diantar kurir toko"
                  : !inMalang
                    ? "Di luar area Malang. Pengantaran khusus area Malang."
                    : `Di luar area pengantaran Malang (maks. ${shop.deliveryMaxKm} km dari toko).`}
              </Text>
              {deliverableHere ? (
                <Text style={[styles.coords, { color: c.heroMuted }]}>
                  Tarif: {formatRupiah(shop.deliveryBaseFee)} +{" "}
                  {formatRupiah(shop.deliveryStepFee)} tiap {shop.deliveryStepM}{" "}
                  m. Ongkir dibayar terpisah (tunai ke kurir / QRIS).
                </Text>
              ) : null}
              {deliverableHere && courierToday ? (
                <Pressable
                  style={[styles.gpsButton, { marginTop: 12 }]}
                  onPress={() =>
                    router.push({
                      pathname: "/orders/new",
                      params: { fulfillment: "antar" },
                    })
                  }
                >
                  <Ionicons name="bicycle" size={18} color="#14213D" />
                  <Text style={styles.gpsButtonText}>
                    Pesan dengan Pengantaran
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Hasil cek pengantaran */}
        {result ? (
          <View style={[styles.resultCard, { backgroundColor: c.successSoft }]}>
            <Ionicons name="checkmark-circle" size={24} color={c.success} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={[styles.resultTitle, { color: c.text }]}>
                Bisa diantar ke {result.city}
              </Text>
              <Text style={{ color: c.muted, marginTop: 2 }}>
                Kurir toko mengantar {result.estimate}. Ongkir dihitung dari
                jarak GPS saat membuat pesanan.
              </Text>
            </View>
          </View>
        ) : null}
        {resultError ? (
          <View style={[styles.resultCard, { backgroundColor: c.dangerSoft }]}>
            <Ionicons name="close-circle" size={24} color={c.danger} />
            <Text style={{ flex: 1, marginLeft: 10, color: c.text }}>
              {resultError}
            </Text>
          </View>
        ) : null}

        <Text style={[styles.description, { color: c.muted }]}>
          Atau pilih provinsi lalu kota tujuan untuk cek apakah kotamu masuk
          area pengantaran (khusus Malang).
        </Text>

        {selectedProvince ? (
          <View style={styles.rowBetween}>
            <Text
              style={[styles.sectionTitle, { color: c.text }]}
              numberOfLines={1}
            >
              Kota di {selectedProvince.name}
            </Text>
            <Pressable onPress={backToProvinces}>
              <Text style={[styles.link, { color: c.primary }]}>
                Ganti provinsi
              </Text>
            </Pressable>
          </View>
        ) : (
          <Text style={[styles.sectionTitle, { color: c.text }]}>
            Pilih Provinsi
          </Text>
        )}

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={c.primary} />
            <Text style={{ color: c.muted, marginTop: 8 }}>
              Mengambil data dari server...
            </Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.center}>
            <Text style={[styles.errorText, { color: c.danger }]}>{error}</Text>
            <Pressable
              style={[styles.button, { backgroundColor: c.primary }]}
              onPress={() =>
                selectedProvince
                  ? handleSelectProvince(selectedProvince)
                  : loadProvinces()
              }
            >
              <Text style={[styles.buttonText, { color: c.onPrimary }]}>
                Coba Lagi
              </Text>
            </Pressable>
          </View>
        ) : null}

        {!loading && !error ? (
          <View style={[styles.listCard, card]}>
            <GlassFill />
            {list.map((item, index) => (
              <Pressable
                key={item.id}
                style={[
                  styles.item,
                  index > 0 && { borderTopWidth: 1, borderTopColor: c.border },
                ]}
                onPress={() =>
                  selectedProvince
                    ? handleSelectCity(item as City)
                    : handleSelectProvince(item as Province)
                }
              >
                <View
                  style={[styles.itemIcon, { backgroundColor: c.primarySoft }]}
                >
                  <Ionicons
                    name={selectedProvince ? "business-outline" : "map-outline"}
                    size={18}
                    color={c.primary}
                  />
                </View>
                <Text style={[styles.itemText, { color: c.text }]}>
                  {item.name}
                </Text>
                {checkingCity === item.id ? (
                  <ActivityIndicator size="small" color={c.primary} />
                ) : (
                  <Ionicons name="chevron-forward" size={18} color={c.muted} />
                )}
              </Pressable>
            ))}
          </View>
        ) : null}

        <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
          <Text style={[styles.link, { color: c.primary }]}>Kembali</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  gpsCard: {
    borderRadius: 24,
    padding: 18,
    marginBottom: 16,
    overflow: "hidden",
  },
  bubble: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    top: -60,
    right: -50,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  gpsTop: { flexDirection: "row", alignItems: "center" },
  gpsIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  gpsTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "800" },
  gpsSub: { fontSize: 12, marginTop: 3, lineHeight: 17 },
  gpsButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FCA311",
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 16,
  },
  gpsButtonText: { color: "#14213D", fontWeight: "800", fontSize: 15 },
  alert: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 12,
    marginTop: 12,
  },
  alertText: { color: "#FECACA", flex: 1, fontSize: 13 },
  gpsResult: { marginTop: 16 },
  address: { color: "#FFFFFF", fontWeight: "700", marginBottom: 10 },
  metricRow: { flexDirection: "row", gap: 8 },
  metric: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: "center",
  },
  metricValue: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  metricLabel: { fontSize: 11, marginTop: 2 },
  coords: { fontSize: 11, marginTop: 10, lineHeight: 16 },
  verdict: { fontWeight: "700", marginTop: 8 },
  description: { fontSize: 13, lineHeight: 19, marginBottom: 12 },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 10,
    flexShrink: 1,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  listCard: { borderRadius: 20, paddingHorizontal: 12 },
  item: { flexDirection: "row", alignItems: "center", paddingVertical: 12 },
  itemIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  itemText: { flex: 1, marginLeft: 12, fontSize: 15, fontWeight: "600" },
  resultCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    marginBottom: 16,
  },
  resultTitle: { fontWeight: "800", fontSize: 15 },
  center: { alignItems: "center", paddingVertical: 24 },
  errorText: { textAlign: "center", marginBottom: 12 },
  button: { paddingVertical: 11, paddingHorizontal: 22, borderRadius: 12 },
  buttonText: { fontWeight: "800" },
  secondaryButton: { padding: 14, alignItems: "center" },
  link: { fontWeight: "700" },
});
