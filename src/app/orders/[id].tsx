import { useState } from "react";
import { View, Text, Pressable, StyleSheet, Image, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard"; // MODUL 5: akses clipboard sistem (library lain)
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "../../constants/themecontext";
import { useOrders } from "../../constants/ordercontext";
import { formatRupiah, formatFileSize, getStatusColor } from "../../data/service";

export default function OrderDetailPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { darkMode } = useTheme();
  const { orders } = useOrders(); // ambil dari state, jadi pesanan baru juga bisa dibuka
  const order = orders.find((item) => item.id === id);
  const [copied, setCopied] = useState(false);

  // MODUL 5: salin ID pesanan ke clipboard HP, misalnya untuk dikirim ke admin lewat WhatsApp
  const copyOrderId = async () => {
    if (!order) return;
    await Clipboard.setStringAsync(order.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000); // label kembali normal setelah 2 detik
  };
  const backgroundColor = darkMode ? "#101827" : "#f6f0f4";
  const textColor = darkMode ? "#FFFFFF" : "#111111";
  const cardColor = darkMode ? "#1E293B" : "#FFFFFF";
  if (!order) {
    return (
      <View style={[styles.container, { backgroundColor }]}>
        <Text style={[styles.title, { color: textColor }]}> Pesanan tidak ditemukan </Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.link}>Kembali</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <ScrollView style={{ backgroundColor }} contentContainerStyle={styles.container}>
      {/* Stack.Screen di dalam halaman: judul header ikut id pesanan */}
      <Stack.Screen options={{ title: `Pesanan ${order.id}` }} />
      <View style={[styles.card, { backgroundColor: cardColor }]}>
        <Text style={[styles.title, { color: textColor }]}> {order.title} </Text>
        <View style={styles.idRow}>
          <Text style={[styles.subtitle, { marginBottom: 0 }]}>ID Pesanan: {order.id}</Text>
          <Pressable style={styles.copyButton} onPress={copyOrderId}>
            <Ionicons name={copied ? "checkmark" : "copy-outline"} size={14} color="#2563EB" />
            <Text style={styles.copyText}>{copied ? "Tersalin" : "Salin"}</Text>
          </Pressable>
        </View>
        {order.serviceName ? (
          <Text style={styles.subtitle}>Layanan: {order.serviceName} · {order.sheets} lembar</Text>
        ) : null}
        {order.discount ? (
          <Text style={[styles.subtitle, { color: "#DC2626" }]}>
            Promo {order.voucherCode}: -{formatRupiah(order.discount)}
          </Text>
        ) : null}
        <Text style={[styles.total, { color: darkMode ? "#86EFAC" : "green" }]}>
          {formatRupiah(order.total)}
        </Text>
        <Text style={[styles.status, { backgroundColor: getStatusColor(order.status) }]}> Status: {order.status} </Text>
      </View>

      {/* MODUL 5: file yang dilampirkan saat membuat pesanan */}
      {order.attachment ? (
        <View style={[styles.card, { backgroundColor: cardColor }]}>
          <Text style={[styles.fileTitle, { color: textColor }]}>File yang dicetak</Text>
          {order.attachment.mimeType?.startsWith("image/") ? (
            <Image source={{ uri: order.attachment.uri }} style={styles.preview} resizeMode="contain" />
          ) : null}
          <Text style={styles.subtitle}>Nama: {order.attachment.name}</Text>
          <Text style={styles.subtitle}>Ukuran: {formatFileSize(order.attachment.size)}</Text>
          <Text style={styles.subtitle}>Tipe: {order.attachment.mimeType ?? "-"}</Text>
          <Text style={styles.subtitle}>Sumber: {order.attachment.source}</Text>
        </View>
      ) : null}
      <Pressable style={styles.button} onPress={() => router.back()} >
        <Text style={styles.buttonText}>Kembali ke Pesanan</Text>
      </Pressable>
      <Pressable style={styles.secondaryButton} onPress={() => router.replace("/")} >
        <Text style={styles.link}>Kembali ke Home</Text>
      </Pressable>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24 },
  idRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  copyButton: {
    flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderColor: "#2563EB",
    borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3,
  },
  copyText: { color: "#2563EB", fontSize: 12, fontWeight: "600" },
  fileTitle: { fontSize: 16, fontWeight: "bold", marginBottom: 10 },
  preview: { width: "100%", height: 180, borderRadius: 10, marginBottom: 10, backgroundColor: "#00000010" },
  card: { padding: 20, borderRadius: 16, marginTop: 12 },
  title: { fontSize: 22, fontWeight: "bold", marginBottom: 12 },
  subtitle: { color: "#808080", fontSize: 15, marginBottom: 8 },
  total: { fontSize: 18, fontWeight: "bold" },
  status: { alignSelf: "flex-start", marginTop: 12, padding: 6, borderRadius: 8, overflow: "hidden", color: "#111111" },
  button: { backgroundColor: "#2563EB", padding: 14, borderRadius: 10, alignItems: "center", marginTop: 20 },
  buttonText: { color: "#FFFFFF", fontWeight: "bold" },
  secondaryButton: { padding: 14, alignItems: "center" },
  link: { color: "#2563EB", fontWeight: "600" },
});