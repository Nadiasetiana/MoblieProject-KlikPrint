import { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, Alert, Image, ActivityIndicator, } from "react-native";

import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { styles } from "../constants/styles";
import * as themecontext from "../context/themecontext";
import { useAuth } from "../context/AuthContext";

import { orders, type OrderStatus } from "../data/orders";
import { services } from "../data/services";

import type { Product } from "../types/product";
import { getProducts } from "../services/api";

import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";

// Fungsi menentukan warna status pesanan
const getStatusColor = (status: OrderStatus) => {
  if (status === "selesai") return "#0bb647";
  else if (status === "dicetak") return "#5295ec";
  else return "#f2da82";
};

export default function Index() {
  const router = useRouter();

  const { darkMode, toggleTheme } = themecontext.useTheme();
  const { user, signOut } = useAuth();

  // State produk API
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // State dokumen yang dipilih
  const [selectedDocument, setSelectedDocument] =
    useState<DocumentPicker.DocumentPickerAsset | null>(null);

  // Mengambil produk dari API
  async function loadProducts() {
    try {
      setLoading(true);
      setError("");

      const result = await getProducts();
      setProducts(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan"
      );
    } finally { setLoading(false); }
  }

  // Mengambil produk saat halaman dibuka
  useEffect(() => { loadProducts(); }, []);

  // Fungsi logout
  const handleLogout = async () => {
    try {
      await signOut();
    } catch (err) {
      Alert.alert(
        "Logout Gagal",
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat logout."
      );
    }
  };

  // Memilih dokumen dari perangkat
const pickDocument = async () => {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "image/*",
      ],
      copyToCacheDirectory: true,
    });

    if (!result.assets || result.assets.length === 0) return;

    const document = result.assets[0];

    setSelectedDocument(document);

    await Haptics.selectionAsync();
  } catch (error) {
    Alert.alert(
      "Gagal",
      "Dokumen tidak berhasil dipilih."
    );
  }
};

  // Menghapus dokumen yang dipilih
const removeDocument = async () => {
  setSelectedDocument(null);
  await Haptics.impactAsync(
    Haptics.ImpactFeedbackStyle.Light
  );
};

  // Pengaturan warna berdasarkan tema
  const backgroundColor = darkMode ? "#101827" : "#f6f3f5";
  const textColor = darkMode ? "#FFFFFF" : "#000000";
  const subtitleColor = "grey";
  const cardColor = darkMode ? "#0f0c21" : "#FFFFFF";

  // Format harga ke Rupiah
  const formatRupiah = (amount: number) =>
    "Rp " + amount.toLocaleString("id-ID");

  return (
    <ScrollView
      style={[styles.container, { backgroundColor }]}
      contentContainerStyle={{ paddingBottom: 24 }}
    >
      {/* Judul aplikasi */}
      <Text style={[styles.title, { color: textColor }]}>
        KlikPrint
      </Text>

      <Text style={[styles.subtitle, { color: subtitleColor }]}>
        Cetak dokumen, foto, dan poster tanpa antre.
      </Text>

      {/* Tombol Dark Mode */}
      <Pressable
        style={styles.themeButton}
        onPress={toggleTheme}
      >
        <Ionicons
          name={darkMode ? "moon" : "sunny"}
          size={18}
          color="#FFFFFF"
        />

        <Text style={styles.themeButtonText}>
          {darkMode ? "Dark Mode" : "Light Mode"} · Pengaturan Tema
        </Text>
      </Pressable>

{/* Tombol menuju halaman notifikasi */}
<Pressable
  style={{
    backgroundColor: "#f1a1ae",
    padding: 14,
    borderRadius: 10,
    marginBottom: 16,
    alignItems: "center",
  }}
  onPress={() => router.push("/notifications")}
>
  <Text style={{ color: "#FFFFFF", fontWeight: "bold" }}>
    Pengaturan Notifikasi
  </Text>
</Pressable>


      {/* Informasi akun dan Logout */}
      <View
        style={{
          backgroundColor: cardColor,
          padding: 15,
          borderRadius: 12,
          marginBottom: 16,
        }}
      >
        <Text style={{ color: textColor, marginBottom: 10 }}>
          Login sebagai:
        </Text>

        <Text
          style={{
            color: textColor,
            fontWeight: "bold",
            marginBottom: 12,
          }}
        >
          {user?.email ?? "Pengguna"}
        </Text>

        <Pressable
          style={{
            backgroundColor: "#f1a1ae",
            padding: 12,
            borderRadius: 10,
            alignItems: "center",
          }}
          onPress={handleLogout}
        >
          <Text style={{ color: "#FFFFFF", fontWeight: "bold" }}>
            Logout
          </Text>
        </Pressable>
      </View>

      {/* Layanan Cetak */}
      <Text style={[styles.sectionTitle, { color: textColor }]}>
        Layanan Cetak
      </Text>

      {services.map((service) => (
        <Pressable
          key={service.id}
          style={[
            styles.card,
            { backgroundColor: cardColor },
          ]}
          onPress={() =>
            Alert.alert(
              service.name,
              `Harga ${formatRupiah(service.price)} per lembar`
            )
          }
        >
          <Ionicons
            name={service.icon}
            size={28}
            color="green"
          />

          <View style={styles.cardBody}>
            <View style={styles.titleRow}>
              <Text
                style={[
                  styles.cardTitle,
                  { color: textColor },
                ]}
              >
                {service.name}
              </Text>

              {service.badge ? (
                <Text style={styles.badge}>
                  {service.badge}
                </Text>
              ) : null}
            </View>

            <Text
              style={[
                styles.cardSubtitle,
                { color: subtitleColor },
              ]}
            >
              {service.description}
            </Text>

            <Text style={styles.cardPrice}>
              {formatRupiah(service.price)} / lembar
            </Text>
          </View>
        </Pressable>
      ))}

      {/* Pilih Dokumen untuk Dicetak */}
<Text style={[styles.sectionTitle, { color: textColor }]}>
  Dokumen untuk Dicetak
</Text>

<View
  style={{
    backgroundColor: cardColor,
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  }}
>
  <Pressable
    onPress={pickDocument}
    style={{
      backgroundColor: "#210a43",
      padding: 14,
      borderRadius: 10,
      alignItems: "center",
    }}
  >
    <Text style={{ color: "#FFFFFF", fontWeight: "bold" }}>
      Pilih Dokumen
    </Text>
  </Pressable>

  {selectedDocument && (
    <View style={{ marginTop: 14 }}>
      <Text style={{ color: textColor, fontWeight: "bold" }}>
        {selectedDocument.name}
      </Text>

      <Text style={{ color: subtitleColor, marginTop: 4 }}>
        Tipe: {selectedDocument.mimeType ?? "Tidak diketahui"}
      </Text>

      <Text style={{ color: subtitleColor, marginTop: 4 }}>
        Ukuran:{" "}
        {selectedDocument.size
          ? `${(selectedDocument.size / 1024).toFixed(2)} KB`
          : "Tidak diketahui"}
      </Text>

      <Pressable
        onPress={removeDocument}
        style={{
          backgroundColor: "#E85D75",
          padding: 10,
          borderRadius: 8,
          marginTop: 12,
          alignItems: "center",
        }}
      >
        <Text style={{ color: "#FFFFFF", fontWeight: "bold" }}>
          Hapus Dokumen
        </Text>
      </Pressable>
    </View>
  )}
</View>

      {/* Rekomendasi Produk dari API */}
      <Text style={[styles.sectionTitle, { color: textColor }]}>
        Rekomendasi Produk
      </Text>

      {/* Loading */}
      {loading && (
        <View style={{ padding: 20, alignItems: "center" }}>
          <ActivityIndicator size="large" color="green" />
          <Text style={{ color: textColor }}>
            Memuat produk...
          </Text>
        </View>
      )}

      {/* Error */}
      {!!error && (
        <View style={{ padding: 15 }}>
          <Text style={{ color: "red" }}>
            {error}
          </Text>

          <Pressable onPress={loadProducts}>
            <Text style={{ color: "green", marginTop: 8 }}>
              Coba Lagi
            </Text>
          </Pressable>
        </View>
      )}

      {/* Menampilkan produk API */}
      {!loading &&
        !error &&
        products.map((product) => (
          <View
            key={product.id}
            style={[
              styles.card,
              {
                backgroundColor: cardColor,
                alignItems: "center",
              },
            ]}
          >
            <Image
              source={{ uri: product.thumbnail }}
              style={{
                width: 80,
                height: 80,
                borderRadius: 8,
              }}
            />

            <View style={styles.cardBody}>
              <Text
                style={[
                  styles.cardTitle,
                  { color: textColor },
                ]}
              >
                {product.title}
              </Text>

              <Text
                style={[
                  styles.cardSubtitle,
                  { color: subtitleColor },
                ]}
                numberOfLines={2}
              >
                {product.description}
              </Text>

              <Text style={styles.cardPrice}>
                {formatRupiah(product.price)}
              </Text>
            </View>
          </View>
        ))}

      {/* Pesanan Terakhir */}
      <Text style={[styles.sectionTitle, { color: textColor }]}>
        Pesanan Terakhir
      </Text>

      {orders.map((order) => (
        <Pressable
          key={order.id}
          style={[
            styles.card,
            { backgroundColor: cardColor },
          ]}
          onPress={() =>
            router.push({
              pathname: "/orders/[id]",
              params: { id: order.id },
            })
          }
        >
          <View style={styles.cardBody}>
            <Text
              style={[
                styles.cardTitle,
                { color: textColor },
              ]}
            >
              {order.title}
            </Text>

            <Text
              style={[
                styles.cardSubtitle,
                { color: subtitleColor },
              ]}
            >
              {order.id}
            </Text>

            <Text style={styles.cardPrice}>
              {formatRupiah(order.total)}
            </Text>
          </View>

          <Text
            style={[
              styles.status,
              {
                backgroundColor: getStatusColor(order.status),
              },
            ]}
          >
            {order.status}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
