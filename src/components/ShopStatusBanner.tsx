// =====================================================================
// FITUR: JAM BUKA TOKO (status buka / tutup)
// useShopStatus(): ambil status toko dari server (get_shop_status), diulang tiap menit
// <ShopStatusBanner />: penanda "Buka" / "Tutup" yang dipakai di Home & Buat Pesanan
// =====================================================================
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Palette } from "../constants/palette";
import {
    fetchShopStatus,
    formatClock,
    formatOpenAt,
    type ShopStatus,
} from "../services/shopSettingsApi";

export function useShopStatus() {
  const [status, setStatus] = useState<ShopStatus | null>(null);
  useEffect(() => {
    const load = () =>
      fetchShopStatus()
        .then(setStatus)
        .catch(() => setStatus(null));
    load();
    const timer = setInterval(load, 60 * 1000);
    return () => clearInterval(timer);
  }, []);
  return status;
}

// Kalimat untuk toko yang sedang tutup
export const closedMessage = (s: ShopStatus): string => {
  if (s.tempClosed) return s.closedNote || "Toko tutup sementara.";
  const next = s.nextOpenAt ? `Buka lagi ${formatOpenAt(s.nextOpenAt)}.` : "";
  return [s.closedNote, next].filter(Boolean).join(" ");
};

type Props = {
  status: ShopStatus | null;
  c: Palette;
  variant?: "hero" | "card"; // hero = di atas header navy, card = kartu biasa
};

export default function ShopStatusBanner({
  status,
  c,
  variant = "card",
}: Props) {
  if (!status) return null; // belum dimuat / SQL belum dijalankan -> tidak tampil

  const open = status.isOpen;
  const title = open
    ? "Buka sekarang"
    : status.tempClosed
      ? "Tutup sementara"
      : "Toko tutup";
  const detail = open
    ? `Hari ini ${formatClock(status.openTime)}–${formatClock(status.closeTime)}`
    : closedMessage(status);
  const extra =
    !open && status.acceptWhenClosed
      ? "Pesanan tetap bisa dikirim dan dikerjakan saat toko buka."
      : !open
        ? "Pesanan baru belum bisa dikirim."
        : "";

  if (variant === "hero") {
    return (
      <View style={styles.heroPill}>
        <View
          style={[
            styles.dot,
            { backgroundColor: open ? "#4ADE80" : "#F87171" },
          ]}
        />
        <Text style={styles.heroText} numberOfLines={2}>
          <Text style={{ fontWeight: "800" }}>{title}</Text>
          {detail ? ` · ${detail}` : ""}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: open ? c.successSoft : c.dangerSoft },
      ]}
    >
      <Ionicons
        name={open ? "storefront" : "moon"}
        size={20}
        color={open ? c.success : c.danger}
      />
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: open ? c.success : c.danger }]}>
          {title}
        </Text>
        {detail ? (
          <Text style={[styles.detail, { color: c.text }]}>{detail}</Text>
        ) : null}
        {extra ? (
          <Text style={[styles.detail, { color: c.muted }]}>{extra}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    marginTop: 12,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.12)",
    maxWidth: "100%",
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  heroText: { color: "#FFFFFF", fontSize: 12, flexShrink: 1 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    marginBottom: 14,
  },
  title: { fontSize: 14, fontWeight: "800" },
  detail: { fontSize: 12, marginTop: 2 },
});
