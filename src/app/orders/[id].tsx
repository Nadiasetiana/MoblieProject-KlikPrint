import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard"; // MODUL 5: akses clipboard sistem (library lain)
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser"; // FITUR STORAGE: pratinjau file di dalam aplikasi
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { GlassBackground, GlassFill } from "../../components/Glass";
import { useOrders } from "../../constants/ordercontext";
import { getPalette, getStatusStyle } from "../../constants/palette";
import { useTheme } from "../../constants/themecontext";
import {
  formatFileSize,
  formatOrderTime,
  formatRupiah,
  FULFILLMENT_LABEL,
  getNextStatus,
  type OrderStatus,
} from "../../data/service";
import { formatDistance } from "../../services/location"; // FITUR PENGANTARAN
// MODUL 6: pengingat ambil pesanan (notifikasi lokal terjadwal, waktunya dipilih pelanggan)
import TimeStepper from "../../components/TimeStepper";
import {
  cancelPickupReminder,
  getPickupReminder,
  notificationsSupported,
  schedulePickupReminder,
} from "../../services/notifications";
// FITUR STORAGE: buka / unduh file cetak dari Supabase Storage
import { getOrderFileUrl } from "../../services/storageApi";
// FITUR QR AMBIL: QR yang ditunjukkan pelanggan ke kasir
import PickupQR from "../../components/PickupQR";
// FITUR ANTREAN: posisi antrean + perkiraan selesai (dihitung di server)
import {
  fetchQueueInfo,
  formatDuration,
  formatEta,
  type QueueInfo,
} from "../../services/queueApi";
import { formatOpenAt } from "../../services/shopSettingsApi"; // FITUR JAM BUKA
// FITUR PEMBAYARAN: kartu bayar (unggah bukti / verifikasi admin)
import PaymentCard from "../../components/PaymentCard";
// FITUR PENGANTARAN: ongkir punya kartu bayar sendiri
import DeliveryPaymentCard from "../../components/DeliveryPaymentCard";
// FITUR TAMBAHAN: rating, struk PDF, chat toko
import RatingCard from "../../components/RatingCard";
import { chatShop } from "../../services/contact";
import { shareReceipt } from "../../services/receipt";
import {
  DEFAULT_SHOP_SETTINGS,
  fetchShopSettings,
} from "../../services/shopSettingsApi";

// Waktu awal pilihan: 1 jam dari sekarang, dibulatkan ke 15 menit berikutnya
const defaultPickupTime = () => {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  return d;
};

// "Hari ini, 16.00" / "Besok, 08.30" / "Sen, 29 Des, 10.00"
const formatPickup = (d: Date) => {
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const time = d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (d.toDateString() === today.toDateString()) return `Hari ini, ${time}`;
  if (d.toDateString() === tomorrow.toDateString()) return `Besok, ${time}`;
  return `${d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
};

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

  // MODUL 6: pengingat ambil pesanan
  const [pickupAt, setPickupAt] = useState<Date | null>(null); // jadwal yang sedang aktif
  const initial = defaultPickupTime();
  const [pickupDay, setPickupDay] = useState(0); // 0 = hari ini, 1 = besok, 2 = lusa
  const [pickupHour, setPickupHour] = useState(initial.getHours());
  const [pickupMinute, setPickupMinute] = useState(initial.getMinutes());
  const [pickupBusy, setPickupBusy] = useState(false);
  const [pickupMessage, setPickupMessage] = useState("");

  // FITUR STORAGE: pratinjau & tombol buka/unduh file dari Supabase Storage
  const [remotePreview, setRemotePreview] = useState<string | null>(null);
  const [fileBusy, setFileBusy] = useState<"open" | "download" | null>(null);
  const [fileMessage, setFileMessage] = useState("");
  const filePath = order?.attachment?.path;
  const isImage = !!order?.attachment?.mimeType?.startsWith("image/");

  // FITUR STRUK & CHAT TOKO
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [receiptMsg, setReceiptMsg] = useState("");
  const [shopWa, setShopWa] = useState(DEFAULT_SHOP_SETTINGS.whatsapp);
  useEffect(() => {
    fetchShopSettings()
      .then((s) => setShopWa(s.whatsapp))
      .catch(() => {});
  }, []);

  const downloadReceipt = async () => {
    if (!order) return;
    setReceiptBusy(true);
    setReceiptMsg("");
    try {
      await shareReceipt(order);
    } catch (err) {
      setReceiptMsg(err instanceof Error ? err.message : "Struk gagal dibuat.");
    } finally {
      setReceiptBusy(false);
    }
  };

  const openChat = () => {
    if (!order) return;
    chatShop(shopWa, order).catch(() =>
      setReceiptMsg("WhatsApp tidak bisa dibuka di perangkat ini."),
    );
  };

  // FITUR ANTREAN: info antrean, diperbarui saat status berubah & setiap 30 detik
  const [queue, setQueue] = useState<QueueInfo | null>(null);
  const inQueue = order?.status === "menunggu" || order?.status === "dicetak";
  useEffect(() => {
    if (!id || !inQueue) {
      setQueue(null);
      return;
    }
    const load = () =>
      fetchQueueInfo(id)
        .then(setQueue)
        .catch(() => setQueue(null));
    load();
    const timer = setInterval(load, 30 * 1000);
    return () => clearInterval(timer);
  }, [id, order?.status]);

  // Gambar yang tidak ada di HP ini (misal dilihat admin) diambil dari Storage
  useEffect(() => {
    setRemotePreview(null);
    if (!filePath || !isImage || order?.attachment?.uri) return;
    getOrderFileUrl(filePath)
      .then(setRemotePreview)
      .catch(() => setRemotePreview(null));
  }, [filePath, isImage, order?.attachment?.uri]);

  const openFile = async (download: boolean) => {
    if (!filePath) return;
    setFileBusy(download ? "download" : "open");
    setFileMessage("");
    try {
      const url = await getOrderFileUrl(filePath, download);
      if (download)
        await Linking.openURL(url); // browser HP mengunduh file
      else await WebBrowser.openBrowserAsync(url); // pratinjau di dalam aplikasi
    } catch (err) {
      setFileMessage(
        err instanceof Error ? err.message : "File tidak bisa dibuka.",
      );
    } finally {
      setFileBusy(null);
    }
  };

  // Baca jadwal pengingat ambil yang tersimpan di HP untuk pesanan ini
  useEffect(() => {
    if (!id || !notificationsSupported) return;
    getPickupReminder(id).then((at) => {
      setPickupAt(at);
      if (at) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const day = new Date(at);
        day.setHours(0, 0, 0, 0);
        setPickupDay(
          Math.max(0, Math.round((day.getTime() - today.getTime()) / 86400000)),
        );
        setPickupHour(at.getHours());
        setPickupMinute(at.getMinutes());
      }
    });
  }, [id, order?.status]);

  const chosenPickupDate = (
    day = pickupDay,
    hour = pickupHour,
    minute = pickupMinute,
  ) => {
    const d = new Date();
    d.setDate(d.getDate() + day);
    d.setHours(hour, minute, 0, 0);
    return d;
  };

  // Jadwalkan (atau jadwalkan ulang) pengingat ambil dengan identifier tetap
  const savePickup = async (at: Date) => {
    if (!order) return;
    setPickupBusy(true);
    setPickupMessage("");
    try {
      const notifId = await schedulePickupReminder(
        order.id,
        order.code ?? "Pesanan",
        at,
      );
      if (notifId) {
        setPickupAt(at);
        setPickupMessage(`Kamu akan diingatkan ${formatPickup(at)}.`);
      } else {
        setPickupMessage("Izin notifikasi belum diberikan.");
      }
    } catch (err) {
      setPickupMessage(
        err instanceof Error ? err.message : "Gagal menyimpan pengingat.",
      );
    } finally {
      setPickupBusy(false);
    }
  };

  const togglePickup = async (enabled: boolean) => {
    if (!order) return;
    if (enabled) return savePickup(chosenPickupDate());
    await cancelPickupReminder(order.id);
    setPickupAt(null);
    setPickupMessage("Pengingat ambil dimatikan.");
  };

  // Hari / jam diubah saat pengingat aktif -> langsung dijadwalkan ulang
  const changePickup = (day: number, hour: number, minute: number) => {
    setPickupDay(day);
    setPickupHour(hour);
    setPickupMinute(minute);
    if (pickupAt) savePickup(chosenPickupDate(day, hour, minute));
  };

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
      setActionError(
        err instanceof Error ? err.message : "Gagal mengubah status.",
      );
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
            <Text style={[styles.emptyTitle, { color: c.text }]}>
              Pesanan tidak ditemukan
            </Text>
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
  // FITUR PENGANTARAN: pesanan "antar" -> status siap = sedang diantar, selesai = sampai
  const isAntar = order.fulfillment === "antar";
  const deliveryFee = isAntar ? (order.deliveryFee ?? 0) : 0; // ditagih terpisah, tidak masuk total
  const steps = isAntar
    ? STEPS.map((s) =>
        s.key === "siap"
          ? { ...s, label: "Diantar" }
          : s.key === "selesai"
            ? { ...s, label: "Sampai" }
            : s,
      )
    : STEPS;
  const subtotal = order.total + (order.discount ?? 0); // biaya cetak sebelum promo
  const next = getNextStatus(order.status, order.fulfillment);
  const openMaps = () => {
    if (order.deliveryLat == null || order.deliveryLng == null) return;
    Linking.openURL(
      `https://www.google.com/maps/search/?api=1&query=${order.deliveryLat},${order.deliveryLng}`,
    );
  };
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
            <Ionicons
              name={isAntar ? "bicycle" : "bag-check"}
              size={22}
              color={c.success}
            />
            <Text style={[styles.noticeText, { color: c.success }]}>
              {isAntar
                ? "Pesananmu sedang diantar kurir. Tunjukkan QR di bawah ke kurir saat pesanan sampai."
                : "Pesananmu siap diambil di Toko KlikPrint. Tunjukkan QR di bawah ke kasir."}
            </Text>
          </View>
        ) : null}

        {/* ---------- FITUR ANTREAN: nomor antrean + perkiraan selesai ---------- */}
        {inQueue ? (
          <View style={[styles.card, card]}>
            <GlassFill />
            <View style={styles.queueRow}>
              <View style={[styles.queueBadge, { backgroundColor: c.primary }]}>
                <Text style={[styles.queueLabel, { color: c.onPrimary }]}>
                  ANTREAN
                </Text>
                <Text style={[styles.queueNumber, { color: c.onPrimary }]}>
                  #{queue?.queueNo ?? order.queueNo ?? "-"}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                {queue ? (
                  <>
                    <Text
                      style={[
                        styles.cardTitle,
                        { color: c.text, marginBottom: 2 },
                      ]}
                    >
                      {order.status === "dicetak"
                        ? "Sedang dicetak"
                        : queue.ahead === 0
                          ? "Pesananmu berikutnya!"
                          : `${queue.ahead} pesanan di depanmu`}
                    </Text>
                    <Text style={[styles.subtitle, { color: c.muted }]}>
                      Perkiraan selesai{" "}
                      {formatEta(queue.waitMinutes, queue.startsAt)} (
                      {formatDuration(queue.waitMinutes)})
                    </Text>
                    {/* FITUR JAM BUKA: toko tutup -> pengerjaan dimulai saat buka */}
                    {queue.startsAt.getTime() > Date.now() + 60 * 1000 ? (
                      <Text
                        style={[
                          styles.subtitle,
                          { color: c.warning, marginTop: 2 },
                        ]}
                      >
                        Toko sedang tutup, dikerjakan mulai{" "}
                        {formatOpenAt(queue.startsAt)}.
                      </Text>
                    ) : null}
                  </>
                ) : (
                  <Text style={[styles.subtitle, { color: c.muted }]}>
                    Menghitung antrean...
                  </Text>
                )}
              </View>
            </View>
            <Text style={[styles.queueHint, { color: c.muted }]}>
              Perkiraan bisa berubah tergantung ramainya toko.
            </Text>
          </View>
        ) : null}

        {/* ---------- FITUR QR AMBIL: QR untuk dipindai admin ---------- */}
        {!isAdmin && order.status === "siap" ? (
          <View style={[styles.card, card]}>
            <GlassFill />
            <Text
              style={[styles.cardTitle, { color: c.text, textAlign: "center" }]}
            >
              {isAntar ? "QR Terima Pesanan" : "QR Ambil Pesanan"}
            </Text>
            <PickupQR
              orderId={order.id}
              code={order.code ?? order.id}
              c={c}
              hint={
                isAntar
                  ? "Tunjukkan QR ini ke kurir saat pesanan sampai. Kalau QR tidak terbaca, sebutkan kode di atas."
                  : undefined
              }
            />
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
              <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>
                {order.title}
              </Text>
              <View style={styles.idRow}>
                <Text style={[styles.subtitle, { color: c.muted }]}>
                  ID Pesanan: {order.code}
                </Text>
                <Pressable
                  style={[
                    styles.copyButton,
                    { backgroundColor: c.primarySoft },
                  ]}
                  onPress={copyOrderId}
                >
                  <Ionicons
                    name={copied ? "checkmark" : "copy-outline"}
                    size={13}
                    color={c.primary}
                  />
                  <Text style={[styles.copyText, { color: c.primary }]}>
                    {copied ? "Tersalin" : "Salin"}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Pelacak status: menunggu -> dicetak -> siap -> selesai */}
          {order.status === "dibatalkan" ? (
            <View
              style={[
                styles.notice,
                {
                  backgroundColor: c.dangerSoft,
                  marginTop: 16,
                  marginBottom: 0,
                },
              ]}
            >
              <Ionicons name="close-circle" size={20} color={c.danger} />
              <Text style={[styles.noticeText, { color: c.danger }]}>
                Pesanan ini dibatalkan.
              </Text>
            </View>
          ) : (
            <View style={styles.tracker}>
              {steps.map((step, index) => {
                const done = index <= currentStep;
                return (
                  <View key={step.key} style={styles.trackItem}>
                    <View style={styles.trackLineRow}>
                      <View
                        style={[
                          styles.trackLine,
                          {
                            backgroundColor:
                              index === 0
                                ? "transparent"
                                : done
                                  ? c.primary
                                  : c.border,
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.trackDot,
                          {
                            backgroundColor: done ? c.primary : c.surfaceAlt,
                            borderColor: done ? c.primary : c.border,
                          },
                        ]}
                      >
                        {done ? (
                          <Ionicons
                            name="checkmark"
                            size={12}
                            color={c.onPrimary}
                          />
                        ) : null}
                      </View>
                      <View
                        style={[
                          styles.trackLine,
                          {
                            backgroundColor:
                              index === steps.length - 1
                                ? "transparent"
                                : index < currentStep
                                  ? c.primary
                                  : c.border,
                          },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.trackLabel,
                        { color: done ? c.text : c.muted },
                      ]}
                    >
                      {step.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
          <Text
            style={[
              styles.statusChip,
              { backgroundColor: status.bg, color: status.fg },
            ]}
          >
            {" "}
            Status: {status.label}{" "}
          </Text>
        </View>

        {/* ---------- MODUL 6: PELANGGAN atur sendiri kapan mau ambil cetakan ---------- */}
        {!isAdmin &&
        !isAntar &&
        notificationsSupported &&
        order.status !== "selesai" &&
        order.status !== "dibatalkan" ? (
          <View style={[styles.card, card]}>
            <GlassFill />
            <View style={styles.reminderHead}>
              <Ionicons name="alarm-outline" size={20} color={c.primary} />
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.cardTitle, { color: c.text, marginBottom: 0 }]}
                >
                  Ingatkan saya ambil pesanan
                </Text>
                <Text style={[styles.subtitle, { color: c.muted }]}>
                  {pickupAt
                    ? `Aktif · ${formatPickup(pickupAt)}`
                    : "Pilih hari & jam, lalu nyalakan"}
                </Text>
              </View>
              {pickupBusy ? (
                <ActivityIndicator color={c.primary} />
              ) : (
                <Switch value={!!pickupAt} onValueChange={togglePickup} />
              )}
            </View>

            <View style={styles.dayRow}>
              {["Hari ini", "Besok", "Lusa"].map((label, index) => {
                const active = pickupDay === index;
                return (
                  <Pressable
                    key={label}
                    onPress={() =>
                      changePickup(index, pickupHour, pickupMinute)
                    }
                    style={[
                      styles.dayChip,
                      {
                        backgroundColor: active ? c.primary : c.surfaceAlt,
                        borderColor: active ? c.primary : c.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        { color: active ? c.onPrimary : c.text },
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TimeStepper
              hour={pickupHour}
              minute={pickupMinute}
              onChange={(h, m) => changePickup(pickupDay, h, m)}
              c={c}
              minuteStep={15}
              disabled={pickupBusy}
            />
            {pickupMessage ? (
              <Text
                style={[
                  styles.subtitle,
                  { color: c.info, marginTop: 10, textAlign: "center" },
                ]}
              >
                {pickupMessage}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* ---------- ADMIN: pemesan + aksi ---------- */}
        {isAdmin ? (
          <View style={[styles.card, card]}>
            <GlassFill />
            <Text style={[styles.cardTitle, { color: c.text }]}>Pemesan</Text>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Nama</Text>
              <Text
                style={[styles.rowValue, { color: c.text }]}
                numberOfLines={1}
              >
                {order.customerName ?? "-"}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Email</Text>
              <Text
                style={[styles.rowValue, { color: c.text }]}
                numberOfLines={1}
              >
                {order.customerEmail ?? "-"}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>
                Waktu pesan
              </Text>
              <Text style={[styles.rowValue, { color: c.text }]}>
                {formatOrderTime(order.createdAt)}
              </Text>
            </View>

            {actionError ? (
              <Text style={[styles.errorText, { color: c.danger }]}>
                {actionError}
              </Text>
            ) : null}
            {next ? (
              <Pressable
                style={[
                  styles.button,
                  { backgroundColor: c.primary, marginTop: 12 },
                  busy && { opacity: 0.6 },
                ]}
                onPress={() => changeStatus(next.next)}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator color={c.onPrimary} />
                ) : (
                  <>
                    <Ionicons
                      name="arrow-forward-circle"
                      size={18}
                      color={c.onPrimary}
                    />
                    <Text style={[styles.buttonText, { color: c.onPrimary }]}>
                      {next.label}
                    </Text>
                  </>
                )}
              </Pressable>
            ) : (
              <Text
                style={[styles.subtitle, { color: c.muted, marginTop: 10 }]}
              >
                Tidak ada aksi lagi untuk pesanan ini.
              </Text>
            )}
            {canCancel ? (
              <Pressable
                style={[
                  styles.button,
                  { backgroundColor: c.dangerSoft, marginTop: 8 },
                ]}
                onPress={() => changeStatus("dibatalkan")}
                disabled={busy}
              >
                <Text style={[styles.buttonText, { color: c.danger }]}>
                  Batalkan Pesanan
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* ---------- FITUR PENGANTARAN: alamat tujuan ---------- */}
        {isAntar ? (
          <View style={[styles.card, card]}>
            <GlassFill />
            <View style={styles.reminderHead}>
              <Ionicons name="bicycle-outline" size={20} color={c.primary} />
              <Text
                style={[styles.cardTitle, { color: c.text, marginBottom: 0 }]}
              >
                Alamat pengantaran
              </Text>
            </View>
            {order.deliveryAddress ? (
              <Text
                style={[
                  styles.noteText,
                  { color: c.text, backgroundColor: c.primarySoft },
                ]}
              >
                {order.deliveryAddress}
              </Text>
            ) : null}
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>
                Jarak dari toko
              </Text>
              <Text style={[styles.rowValue, { color: c.text }]}>
                {order.deliveryDistanceKm != null
                  ? formatDistance(order.deliveryDistanceKm)
                  : "-"}
              </Text>
            </View>
            {order.deliveryLat != null && order.deliveryLng != null ? (
              <Pressable
                style={[
                  styles.button,
                  { backgroundColor: c.primary, marginTop: 8 },
                ]}
                onPress={openMaps}
              >
                <Ionicons name="map-outline" size={18} color={c.onPrimary} />
                <Text style={[styles.buttonText, { color: c.onPrimary }]}>
                  {isAdmin ? "Buka Rute di Google Maps" : "Lihat Titik di Peta"}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* ---------- FITUR CATATAN: pesan pelanggan untuk admin ---------- */}
        {order.notes ? (
          <View style={[styles.card, card]}>
            <GlassFill />
            <View style={styles.reminderHead}>
              <Ionicons
                name="chatbox-ellipses-outline"
                size={20}
                color={c.warning}
              />
              <Text
                style={[styles.cardTitle, { color: c.text, marginBottom: 0 }]}
              >
                {isAdmin ? "Catatan dari pelanggan" : "Catatanmu untuk admin"}
              </Text>
            </View>
            <Text
              style={[
                styles.noteText,
                { color: c.text, backgroundColor: c.warningSoft },
              ]}
            >
              {order.notes}
            </Text>
          </View>
        ) : null}

        {/* ---------- RINCIAN (gaya struk) ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <Text style={[styles.cardTitle, { color: c.text }]}>Rincian</Text>
          {order.serviceName ? (
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Layanan</Text>
              <Text style={[styles.rowValue, { color: c.text }]}>
                {order.serviceName} · {order.sheets} lembar
              </Text>
            </View>
          ) : null}
          {/* FITUR OPSI CETAK: opsi yang dipilih pelanggan (penting untuk admin saat mencetak) */}
          {order.printOptions ? (
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>
                Opsi cetak
              </Text>
              <Text style={[styles.rowValue, { color: c.text }]}>
                {order.printOptions}
              </Text>
            </View>
          ) : null}
          {order.unitPrice ? (
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>
                Harga per lembar
              </Text>
              <Text style={[styles.rowValue, { color: c.text }]}>
                {formatRupiah(order.unitPrice)}
              </Text>
            </View>
          ) : null}
          {/* FITUR PENGANTARAN: cara terima + ongkir */}
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: c.muted }]}>
              Pengambilan
            </Text>
            <Text style={[styles.rowValue, { color: c.text }]}>
              {FULFILLMENT_LABEL[order.fulfillment ?? "ambil"]}
            </Text>
          </View>
          {order.discount ? (
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>
                Biaya cetak
              </Text>
              <Text style={[styles.rowValue, { color: c.text }]}>
                {formatRupiah(subtotal)}
              </Text>
            </View>
          ) : null}
          {order.discount ? (
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>
                Promo {order.voucherCode}
              </Text>
              <Text style={[styles.rowValue, { color: c.danger }]}>
                -{formatRupiah(order.discount)}
              </Text>
            </View>
          ) : null}
          <View style={[styles.dashed, { borderColor: c.border }]} />
          <View style={styles.row}>
            <Text style={[styles.totalLabel, { color: c.text }]}>
              Total cetak
            </Text>
            <Text style={[styles.total, { color: c.primary }]}>
              {formatRupiah(order.total)}
            </Text>
          </View>
          {/* FITUR PENGANTARAN: ongkir ditagih terpisah */}
          {isAntar ? (
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>
                Ongkir (tagihan terpisah)
              </Text>
              <Text style={[styles.rowValue, { color: c.text }]}>
                {formatRupiah(deliveryFee)}
              </Text>
            </View>
          ) : null}
        </View>

        {/* ---------- FITUR PEMBAYARAN ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <PaymentCard order={order} isAdmin={isAdmin} c={c} />
        </View>

        {/* ---------- FITUR PENGANTARAN: pembayaran ongkir (terpisah) ---------- */}
        {isAntar ? (
          <View style={[styles.card, card]}>
            <GlassFill />
            <DeliveryPaymentCard order={order} isAdmin={isAdmin} c={c} />
          </View>
        ) : null}

        {/* MODUL 5: file yang dilampirkan saat membuat pesanan */}
        {order.attachment ? (
          <View style={[styles.card, card]}>
            <GlassFill />
            <Text style={[styles.cardTitle, { color: c.text }]}>
              File yang dicetak
            </Text>
            {/* Pratinjau: dari HP pemesan, atau dari Supabase Storage untuk admin */}
            {isImage && (order.attachment.uri || remotePreview) ? (
              <Image
                source={{
                  uri: order.attachment.uri || remotePreview || undefined,
                }}
                style={[styles.preview, { backgroundColor: c.surfaceAlt }]}
                resizeMode="contain"
              />
            ) : null}
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Nama</Text>
              <Text
                style={[styles.rowValue, { color: c.text }]}
                numberOfLines={1}
              >
                {order.attachment.name}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Ukuran</Text>
              <Text style={[styles.rowValue, { color: c.text }]}>
                {formatFileSize(order.attachment.size)}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Tipe</Text>
              <Text
                style={[styles.rowValue, { color: c.text }]}
                numberOfLines={1}
              >
                {order.attachment.mimeType ?? "-"}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.muted }]}>Sumber</Text>
              <Text style={[styles.rowValue, { color: c.text }]}>
                {order.attachment.source}
              </Text>
            </View>

            {/* FITUR STORAGE: file tersimpan di server -> bisa dibuka admin & pelanggan */}
            {filePath ? (
              <View style={styles.fileActions}>
                <Pressable
                  style={[styles.fileButton, { backgroundColor: c.primary }]}
                  onPress={() => openFile(false)}
                  disabled={fileBusy !== null}
                >
                  {fileBusy === "open" ? (
                    <ActivityIndicator color={c.onPrimary} />
                  ) : (
                    <>
                      <Ionicons
                        name="eye-outline"
                        size={17}
                        color={c.onPrimary}
                      />
                      <Text
                        style={[styles.fileButtonText, { color: c.onPrimary }]}
                      >
                        Buka File
                      </Text>
                    </>
                  )}
                </Pressable>
                <Pressable
                  style={[
                    styles.fileButton,
                    { backgroundColor: c.primarySoft },
                  ]}
                  onPress={() => openFile(true)}
                  disabled={fileBusy !== null}
                >
                  {fileBusy === "download" ? (
                    <ActivityIndicator color={c.primary} />
                  ) : (
                    <>
                      <Ionicons
                        name="download-outline"
                        size={17}
                        color={c.primary}
                      />
                      <Text
                        style={[styles.fileButtonText, { color: c.primary }]}
                      >
                        Unduh
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            ) : (
              <Text style={[styles.subtitle, { color: c.muted, marginTop: 8 }]}>
                File belum tersimpan di server (pesanan dibuat sebelum fitur
                unggah file ada).
              </Text>
            )}
            {fileMessage ? (
              <Text style={[styles.errorText, { color: c.danger }]}>
                {fileMessage}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* ---------- FITUR RATING: ulasan setelah pesanan selesai ---------- */}
        {order.status === "selesai" ? (
          <View style={[styles.card, card]}>
            <GlassFill />
            <RatingCard key={order.id} order={order} isAdmin={isAdmin} c={c} />
          </View>
        ) : null}

        {/* ---------- FITUR STRUK PDF & CHAT TOKO ---------- */}
        <View style={[styles.fileActions, { marginTop: 0 }]}>
          <Pressable
            style={[styles.fileButton, { backgroundColor: c.accent }]}
            onPress={downloadReceipt}
            disabled={receiptBusy}
          >
            {receiptBusy ? (
              <ActivityIndicator color={c.onAccent} />
            ) : (
              <>
                <Ionicons name="receipt-outline" size={17} color={c.onAccent} />
                <Text style={[styles.fileButtonText, { color: c.onAccent }]}>
                  Unduh Struk
                </Text>
              </>
            )}
          </Pressable>
          {!isAdmin ? (
            <Pressable
              style={[styles.fileButton, { backgroundColor: "#25D366" }]}
              onPress={openChat}
            >
              <Ionicons name="logo-whatsapp" size={17} color="#FFFFFF" />
              <Text style={[styles.fileButtonText, { color: "#FFFFFF" }]}>
                Chat Toko
              </Text>
            </Pressable>
          ) : null}
        </View>
        {receiptMsg ? (
          <Text
            style={[styles.errorText, { color: c.danger, marginBottom: 6 }]}
          >
            {receiptMsg}
          </Text>
        ) : null}
        <View style={{ height: 10 }} />

        {/* FITUR PESAN ULANG: pelanggan memesan lagi dengan file & opsi yang sama */}
        {!isAdmin &&
        (order.status === "selesai" || order.status === "dibatalkan") ? (
          <Pressable
            style={[
              styles.button,
              { backgroundColor: c.success, marginBottom: 10 },
            ]}
            onPress={() =>
              router.push({
                pathname: "/orders/new",
                params: { reorderId: order.id },
              })
            }
          >
            <Ionicons name="repeat" size={18} color="#FFFFFF" />
            <Text style={[styles.buttonText, { color: "#FFFFFF" }]}>
              Pesan Lagi
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          style={[styles.button, { backgroundColor: c.primary }]}
          onPress={() => router.replace("/")}
        >
          <Ionicons name="home" size={18} color={c.onPrimary} />
          <Text style={[styles.buttonText, { color: c.onPrimary }]}>
            Kembali ke Home
          </Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
          <Text style={[styles.link, { color: c.primary }]}>
            Kembali ke Pesanan
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 16, paddingBottom: 32 },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 24,
  },
  emptyTitle: { fontSize: 18, fontWeight: "800" },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 16,
    marginBottom: 14,
  },
  noticeText: { flex: 1, fontSize: 14, fontWeight: "700", lineHeight: 20 },
  card: { borderRadius: 20, padding: 16, marginBottom: 14 },
  statusTop: { flexDirection: "row", alignItems: "center" },
  statusIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 18, fontWeight: "800" },
  idRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
    flexWrap: "wrap",
  },
  subtitle: { fontSize: 13 },
  copyButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  copyText: { fontSize: 12, fontWeight: "700" },
  tracker: { flexDirection: "row", marginTop: 20 },
  trackItem: { flex: 1, alignItems: "center" },
  trackLineRow: { flexDirection: "row", alignItems: "center", width: "100%" },
  trackLine: { flex: 1, height: 3, borderRadius: 2 },
  trackDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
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
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
    gap: 12,
  },
  rowLabel: { fontSize: 14 },
  rowValue: {
    fontSize: 14,
    fontWeight: "600",
    flexShrink: 1,
    textAlign: "right",
  },
  dashed: { borderTopWidth: 1, borderStyle: "dashed", marginVertical: 8 },
  totalLabel: { fontSize: 15, fontWeight: "800" },
  total: { fontSize: 20, fontWeight: "800" },
  preview: { width: "100%", height: 180, borderRadius: 14, marginBottom: 8 },
  errorText: { fontSize: 13, marginTop: 8 },
  button: {
    flexDirection: "row",
    gap: 8,
    padding: 15,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  buttonText: { fontWeight: "800", fontSize: 15 },
  secondaryButton: { padding: 14, alignItems: "center" },
  link: { fontWeight: "700" },
  reminderHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  dayRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
    justifyContent: "center",
  },
  dayChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  dayText: { fontSize: 13, fontWeight: "700" },
  fileActions: { flexDirection: "row", gap: 10, marginTop: 12 },
  fileButton: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 14,
  },
  fileButtonText: { fontWeight: "800", fontSize: 14 },
  // FITUR ANTREAN
  queueRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  queueBadge: {
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: "center",
    minWidth: 84,
  },
  queueLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  queueNumber: { fontSize: 26, fontWeight: "800" },
  queueHint: { fontSize: 12, marginTop: 10 },
  // FITUR CATATAN
  noteText: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    overflow: "hidden",
  },
});
