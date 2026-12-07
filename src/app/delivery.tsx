import { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, ScrollView, StyleSheet, ActivityIndicator, type ScrollViewInstance } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../constants/themecontext";
import { formatRupiah } from "../data/service";
import { getProvinces, getCities, checkDelivery, type Province, type City, type DeliveryInfo } from "../services/api";
// MODUL 5: akses GPS perangkat
import * as Location from "expo-location";
import { STORE_LOCATION, getShippingByDistance, type DistanceShipping } from "../services/location";

// FITUR BARU: Cek Area Pengantaran (data provinsi & kota dari External API)
export default function DeliveryPage() {
  const router = useRouter();
  const { darkMode } = useTheme();

  const [provinces, setProvinces] = useState<Province[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [selectedProvince, setSelectedProvince] = useState<Province | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [checkingCity, setCheckingCity] = useState<string | null>(null);
  const [result, setResult] = useState<DeliveryInfo | null>(null);
  const [resultError, setResultError] = useState("");
  const scrollRef = useRef<ScrollViewInstance>(null);

  // ---------- MODUL 5: LOKASI GPS ----------
  const [location, setLocation] = useState<Location.LocationObject | null>(null); // null = belum diambil
  const [address, setAddress] = useState("");                 // nama daerah hasil reverse geocode
  const [gpsShipping, setGpsShipping] = useState<DistanceShipping | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState("");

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
      const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLocation(current);

      // 3. Hitung jarak ke toko dan ongkir
      setGpsShipping(getShippingByDistance(current.coords.latitude, current.coords.longitude));

      // 4. Ubah koordinat jadi nama daerah (tidak tersedia di web, jadi boleh gagal)
      try {
        const [place] = await Location.reverseGeocodeAsync(current.coords);
        if (place) setAddress([place.district, place.city ?? place.subregion, place.region].filter(Boolean).join(", "));
      } catch {
        setAddress("");
      }
    } catch {
      setGpsError("Gagal mengambil lokasi. Pastikan GPS/Location Services menyala.");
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
      .then((info) => setResult(info))           // dari resolve()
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

  const backgroundColor = darkMode ? "#101827" : "#f6f0f4";
  const textColor = darkMode ? "#FFFFFF" : "#111111";
  const subtitleColor = darkMode ? "#CBD5E1" : "#666666";
  const cardColor = darkMode ? "#1E293B" : "#FFFFFF";

  const list: (Province | City)[] = selectedProvince ? cities : provinces;

  return (
    <ScrollView ref={scrollRef} style={[styles.container, { backgroundColor }]} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={[styles.description, { color: subtitleColor }]}>
        Pilih provinsi lalu kota tujuan untuk melihat apakah pesananmu bisa diantar dan berapa ongkirnya.
      </Text>

      {/* ---------- MODUL 5: CEK LEWAT GPS ---------- */}
      <View style={[styles.gpsCard, { backgroundColor: cardColor }]}>
        <Text style={[styles.sectionTitle, { color: textColor, marginBottom: 4 }]}>Pakai Lokasi Saya</Text>
        <Text style={{ color: subtitleColor, fontSize: 13, marginBottom: 10 }}>
          Hitung jarak dari {STORE_LOCATION.name} dan ongkir kurir toko secara otomatis.
        </Text>
        <Pressable style={[styles.gpsButton, gpsLoading && { opacity: 0.6 }]} onPress={getMyLocation} disabled={gpsLoading}>
          {gpsLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="locate" size={18} color="#FFFFFF" />
              <Text style={styles.buttonText}>{location ? "Perbarui Lokasi" : "Ambil Lokasi (GPS)"}</Text>
            </>
          )}
        </Pressable>
        {gpsError ? <Text style={[styles.errorText, { marginTop: 10, marginBottom: 0 }]}>{gpsError}</Text> : null}

        {/* Conditional rendering: location masih null saat halaman pertama dibuka */}
        {location && gpsShipping ? (
          <View style={{ marginTop: 12 }}>
            {address ? <Text style={[styles.resultTitle, { color: textColor }]}>{address}</Text> : null}
            <Text style={{ color: subtitleColor }}>Latitude: {location.coords.latitude.toFixed(6)}</Text>
            <Text style={{ color: subtitleColor }}>Longitude: {location.coords.longitude.toFixed(6)}</Text>
            <Text style={{ color: subtitleColor }}>Akurasi: ±{Math.round(location.coords.accuracy ?? 0)} m</Text>
            <Text style={[styles.resultTitle, { color: textColor, marginTop: 8 }]}>
              Jarak ke toko: {gpsShipping.distanceKm.toLocaleString("id-ID", { maximumFractionDigits: 1 })} km
            </Text>
            {gpsShipping.deliverable ? (
              <Text style={{ color: "green", fontWeight: "600" }}>
                Bisa diantar kurir toko · {gpsShipping.cost === 0 ? "Gratis ongkir" : `Ongkir ${formatRupiah(gpsShipping.cost)}`} · {gpsShipping.estimate}
              </Text>
            ) : (
              <Text style={{ color: "#DC2626", fontWeight: "600" }}>
                Di luar jangkauan kurir toko (maks. 25 km). Cek ekspedisi lewat pilihan kota di bawah.
              </Text>
            )}
          </View>
        ) : null}
      </View>

      {/* Hasil cek pengantaran */}
      {result ? (
        <View style={[styles.resultCard, { backgroundColor: darkMode ? "#14532D" : "#DCFCE7" }]}>
          <Ionicons name="checkmark-circle" size={24} color="green" />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={[styles.resultTitle, { color: textColor }]}>Bisa diantar ke {result.city}</Text>
            <Text style={{ color: textColor }}>Ongkir {formatRupiah(result.cost)} · Estimasi {result.estimate}</Text>
          </View>
        </View>
      ) : null}
      {resultError ? (
        <View style={[styles.resultCard, { backgroundColor: darkMode ? "#7F1D1D" : "#FEE2E2" }]}>
          <Ionicons name="close-circle" size={24} color="#DC2626" />
          <Text style={{ flex: 1, marginLeft: 10, color: textColor }}>{resultError}</Text>
        </View>
      ) : null}

      {selectedProvince ? (
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: textColor }]}>Kota di {selectedProvince.name}</Text>
          <Pressable onPress={backToProvinces}>
            <Text style={styles.link}>Ganti provinsi</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={[styles.sectionTitle, { color: textColor }]}>Pilih Provinsi</Text>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={{ color: subtitleColor, marginTop: 8 }}>Mengambil data dari server...</Text>
        </View>
      ) : null}

      {error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            style={styles.button}
            onPress={() => (selectedProvince ? handleSelectProvince(selectedProvince) : loadProvinces())}
          >
            <Text style={styles.buttonText}>Coba Lagi</Text>
          </Pressable>
        </View>
      ) : null}

      {!loading && !error
        ? list.map((item) => (
            <Pressable
              key={item.id}
              style={[styles.item, { backgroundColor: cardColor }]}
              onPress={() =>
                selectedProvince ? handleSelectCity(item as City) : handleSelectProvince(item as Province)
              }
            >
              <Ionicons name={selectedProvince ? "business-outline" : "map-outline"} size={20} color="green" />
              <Text style={[styles.itemText, { color: textColor }]}>{item.name}</Text>
              {checkingCity === item.id ? (
                <ActivityIndicator size="small" color="#2563EB" />
              ) : (
                <Ionicons name="chevron-forward" size={18} color={subtitleColor} />
              )}
            </Pressable>
          ))
        : null}

      <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
        <Text style={styles.link}>Kembali</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "bold",
    marginBottom: 10,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
  },
  itemText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 15,
  },
  gpsCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  gpsButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "green",
    padding: 12,
    borderRadius: 10,
  },
  resultCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
  },
  resultTitle: {
    fontWeight: "bold",
    fontSize: 15,
  },
  center: {
    alignItems: "center",
    paddingVertical: 24,
  },
  errorText: {
    color: "#DC2626",
    textAlign: "center",
    marginBottom: 12,
  },
  button: {
    backgroundColor: "#2563EB",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  secondaryButton: {
    padding: 14,
    alignItems: "center",
  },
  link: {
    color: "#2563EB",
    fontWeight: "600",
  },
});