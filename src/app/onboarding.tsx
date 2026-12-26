// =====================================================================
// FITUR ONBOARDING: 4 slide pengenalan sebelum masuk aplikasi
// - Muncul sekali saja (penanda disimpan di services/onboarding.ts)
// - Geser kiri/kanan (FlatList horizontal + pagingEnabled)
// - Titik indikator melebar mengikuti posisi geser (Animated)
// - "Lewati" / "Mulai Sekarang" -> ke halaman login
// =====================================================================
import { Ionicons } from "@expo/vector-icons";
import { useRef, useState } from "react";
import {
    Animated,
    FlatList,
    Image,
    Pressable,
    StyleSheet,
    Text,
    View,
    useWindowDimensions,
    type NativeScrollEvent,
    type NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { finishOnboarding } from "../services/onboarding";

// Warna tetap (onboarding selalu gelap, menyambung dengan splash navy)
const NAVY = "#0D1527";
const CIRCLE = "#1C2D52";
const CARD = "#16223D";
const LINE = "rgba(255,255,255,0.08)";
const ORANGE = "#FCA311";
const CREAM = "#FBF5EA";
const MUTED = "#A9B3C7";
const GREEN = "#4ADE80";

type Slide = {
  key: string;
  title: string;
  body: string;
  art: () => React.ReactElement;
};

// ---------- ILUSTRASI (dibuat dari View + ikon, tanpa gambar) ----------
function Badge({
  icon,
  color = ORANGE,
  style,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color?: string;
  style: object;
}) {
  return (
    <View style={[styles.badge, { backgroundColor: color }, style]}>
      <Ionicons
        name={icon}
        size={24}
        color={color === ORANGE ? NAVY : "#FFFFFF"}
      />
    </View>
  );
}

function ArtUpload() {
  return (
    <View style={styles.circle}>
      <View style={styles.ring} />
      <View style={[styles.card, { width: 250 }]}>
        <View style={styles.row}>
          <View style={styles.iconBox}>
            <Ionicons name="document-text" size={22} color={ORANGE} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Makalah.pdf</Text>
            <Text style={styles.cardSub}>2,1 MB · 24 halaman</Text>
          </View>
        </View>
        <View style={[styles.row, { marginTop: 12, gap: 6 }]}>
          {["A4", "Berwarna", "Jilid"].map((t) => (
            <View key={t} style={styles.chip}>
              <Text style={styles.chipText}>{t}</Text>
            </View>
          ))}
        </View>
        <View
          style={[
            styles.row,
            { marginTop: 12, justifyContent: "space-between" },
          ]}
        >
          <Text style={styles.cardSub}>Total</Text>
          <Text style={styles.price}>Rp 14.200</Text>
        </View>
      </View>
      <Badge icon="cloud-upload" style={{ top: 18, left: 22 }} />
    </View>
  );
}

function ArtQueue() {
  const steps: {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    done: boolean;
  }[] = [
    { label: "Diterima", icon: "checkmark", done: true },
    { label: "Dicetak", icon: "print", done: true },
    { label: "Siap diambil", icon: "bag-check", done: false },
  ];
  return (
    <View style={styles.circle}>
      <View style={styles.ring} />
      <View style={[styles.card, { width: 240 }]}>
        <View style={[styles.row, { justifyContent: "space-between" }]}>
          <Text style={styles.kicker}>ANTREAN</Text>
          <Text style={styles.queueNo}>#10</Text>
        </View>
        {steps.map((s) => (
          <View key={s.label} style={[styles.row, { marginTop: 10 }]}>
            <View
              style={[
                styles.stepDot,
                { backgroundColor: s.done ? ORANGE : LINE },
              ]}
            >
              <Ionicons name={s.icon} size={13} color={s.done ? NAVY : MUTED} />
            </View>
            <Text
              style={[
                styles.cardTitle,
                { fontSize: 14, color: s.done ? CREAM : MUTED },
              ]}
            >
              {s.label}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.notif}>
        <Ionicons name="notifications" size={16} color={ORANGE} />
        <Text style={styles.notifText}>Pesanan siap diambil ✅</Text>
      </View>
      <Badge icon="time" color="#2D5BA8" style={{ top: 22, right: 26 }} />
    </View>
  );
}

function ArtDelivery() {
  return (
    <View style={styles.circle}>
      <View style={styles.ring} />
      <View style={{ gap: 12 }}>
        <View style={[styles.card, styles.row, { width: 270 }]}>
          <View style={styles.iconBox}>
            <Ionicons name="storefront" size={20} color={ORANGE} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Ambil di toko</Text>
            <Text style={styles.cardSub}>Tunjukkan QR ke kasir</Text>
          </View>
          <Ionicons name="qr-code" size={22} color={CREAM} />
        </View>
        <View
          style={[styles.card, styles.row, { width: 270, borderColor: ORANGE }]}
        >
          <View style={[styles.iconBox, { backgroundColor: ORANGE }]}>
            <Ionicons name="bicycle" size={20} color={NAVY} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              Diantar kurir
            </Text>
            <Text style={styles.cardSub} numberOfLines={1}>
              8,6 km · Malang
            </Text>
          </View>
          <Text style={styles.priceSmall}>Rp 19.200</Text>
        </View>
      </View>
      <Badge icon="location" style={{ bottom: 26, left: 30 }} />
    </View>
  );
}

function ArtReady() {
  const tiles: { label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { label: "Pesan", icon: "add-circle-outline" },
    { label: "Pantau", icon: "notifications-outline" },
    { label: "Terima", icon: "bag-check-outline" },
  ];
  return (
    <View style={styles.circle}>
      <View style={styles.ring} />
      <View
        style={[styles.card, styles.row, { width: 250, paddingVertical: 16 }]}
      >
        <Image
          source={require("../../assets/images/icon.png")}
          style={styles.appIcon}
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>KLIKPRINT</Text>
          <Text style={[styles.cardTitle, { fontSize: 18 }]}>Cetak Saya</Text>
          <View style={styles.okPill}>
            <View style={styles.okDot} />
            <Text style={styles.okText}>Siap dipakai</Text>
          </View>
        </View>
      </View>
      <View style={[styles.row, { gap: 8, marginTop: 12 }]}>
        {tiles.map((t) => (
          <View key={t.label} style={styles.tile}>
            <View style={styles.tileIcon}>
              <Ionicons name={t.icon} size={18} color={ORANGE} />
            </View>
            <Text style={styles.tileText}>{t.label}</Text>
          </View>
        ))}
      </View>
      <Badge
        icon="shield-checkmark"
        color="#2D5BA8"
        style={{ top: 18, left: 26 }}
      />
    </View>
  );
}

const SLIDES: Slide[] = [
  {
    key: "upload",
    title: "Cetak dari Mana Saja",
    body: "Kirim file tugas langsung dari HP. Pilih kertas, warna, dan jilid, harganya langsung muncul.",
    art: ArtUpload,
  },
  {
    key: "queue",
    title: "Pantau Antrean Realtime",
    body: "Lihat nomor antrean dan perkiraan selesai. Ada notifikasi begitu pesananmu siap.",
    art: ArtQueue,
  },
  {
    key: "delivery",
    title: "Ambil atau Diantar",
    body: "Ambil di toko cukup tunjukkan QR, atau minta diantar kurir ke kos dengan ongkir sesuai jarak.",
    art: ArtDelivery,
  },
  {
    key: "ready",
    title: "Cetak Tinggal Klik",
    body: "Tidak perlu antre di fotokopi lagi. Mulai cetak bersama KlikPrint sekarang.",
    art: ArtReady,
  },
];

export default function OnboardingPage() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<Slide>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const [index, setIndex] = useState(0);
  const [listH, setListH] = useState(0); // tinggi area slide, supaya isi slide pas di tengah
  const isLast = index === SLIDES.length - 1;

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const next = () => {
    if (isLast) {
      finishOnboarding(); // _layout.tsx otomatis mengarahkan ke login
      return;
    }
    listRef.current?.scrollToOffset({
      offset: (index + 1) * width,
      animated: true,
    });
    setIndex(index + 1);
  };

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 },
      ]}
    >
      {/* cahaya lembut di latar */}
      <View
        style={[
          styles.glow,
          { top: -140, right: -140, backgroundColor: "#2D5BA8", opacity: 0.16 },
        ]}
      />
      <View
        style={[
          styles.glow,
          { bottom: 60, left: -170, backgroundColor: "#2D5BA8", opacity: 0.12 },
        ]}
      />

      <View style={styles.header}>
        <Text style={styles.brand}>KlikPrint</Text>
        {!isLast ? (
          <Pressable
            style={styles.skip}
            onPress={finishOnboarding}
            accessibilityRole="button"
          >
            <Text style={styles.skipText}>Lewati</Text>
          </Pressable>
        ) : null}
      </View>

      <Animated.FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(s) => s.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={onMomentumEnd}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false },
        )}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
        onLayout={(e) => setListH(e.nativeEvent.layout.height)}
        getItemLayout={(_, i) => ({
          length: width,
          offset: width * i,
          index: i,
        })}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width, height: listH || undefined }]}>
            <item.art />
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.body}>{item.body}</Text>
          </View>
        )}
      />

      {/* titik indikator: yang aktif melebar */}
      <View style={styles.dots}>
        {SLIDES.map((s, i) => {
          const range = [(i - 1) * width, i * width, (i + 1) * width];
          const w = scrollX.interpolate({
            inputRange: range,
            outputRange: [8, 28, 8],
            extrapolate: "clamp",
          });
          const op = scrollX.interpolate({
            inputRange: range,
            outputRange: [0.35, 1, 0.35],
            extrapolate: "clamp",
          });
          return (
            <Animated.View
              key={s.key}
              style={[styles.dot, { width: w, opacity: op }]}
            />
          );
        })}
      </View>

      <View style={styles.buttonWrap}>
        <Pressable
          style={styles.button}
          onPress={next}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>
            {isLast ? "Mulai Sekarang" : "Selanjutnya"}
          </Text>
          <Ionicons
            name={isLast ? "rocket" : "arrow-forward"}
            size={18}
            color={NAVY}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: NAVY, overflow: "hidden" },
  glow: { position: "absolute", width: 320, height: 320, borderRadius: 160 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    height: 44,
  },
  brand: { color: CREAM, fontSize: 22, fontWeight: "800" },
  skip: {
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  skipText: { color: MUTED, fontWeight: "700" },
  slide: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  circle: {
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: CIRCLE,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 36,
  },
  ring: {
    position: "absolute",
    width: 250,
    height: 250,
    borderRadius: 125,
    borderWidth: 1,
    borderColor: LINE,
  },
  card: {
    backgroundColor: CARD,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: LINE,
    gap: 0,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(252,163,17,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: { color: CREAM, fontSize: 15, fontWeight: "800" },
  cardSub: { color: MUTED, fontSize: 12, marginTop: 2 },
  chip: {
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  chipText: { color: CREAM, fontSize: 12, fontWeight: "700" },
  price: { color: ORANGE, fontSize: 20, fontWeight: "800" },
  priceSmall: { color: ORANGE, fontSize: 14, fontWeight: "800" },
  kicker: { color: MUTED, fontSize: 11, fontWeight: "800", letterSpacing: 1.5 },
  queueNo: { color: ORANGE, fontSize: 28, fontWeight: "800" },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  notif: {
    position: "absolute",
    bottom: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: CARD,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "rgba(252,163,17,0.4)",
  },
  notifText: { color: CREAM, fontSize: 12, fontWeight: "700" },
  badge: {
    position: "absolute",
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: NAVY,
  },
  appIcon: { width: 56, height: 56, borderRadius: 14 },
  okPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
    backgroundColor: "rgba(74,222,128,0.12)",
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  okDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: GREEN },
  okText: { color: GREEN, fontSize: 11, fontWeight: "700" },
  tile: {
    width: 78,
    alignItems: "center",
    backgroundColor: CARD,
    borderRadius: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: LINE,
  },
  tileIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "rgba(252,163,17,0.15)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  tileText: { color: CREAM, fontSize: 12, fontWeight: "700" },
  title: {
    color: CREAM,
    fontSize: 28,
    fontWeight: "800",
    textAlign: "center",
    maxWidth: 520,
  },
  body: {
    color: MUTED,
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
    marginTop: 10,
    maxWidth: 460,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginBottom: 22,
  },
  dot: { height: 8, borderRadius: 4, backgroundColor: ORANGE },
  buttonWrap: { paddingHorizontal: 24, alignItems: "center" },
  button: {
    width: "100%",
    maxWidth: 520,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ORANGE,
    paddingVertical: 17,
    borderRadius: 18,
  },
  buttonText: { color: NAVY, fontSize: 17, fontWeight: "800" },
});
