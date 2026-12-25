// =====================================================================
// MODUL 6: PUSAT NOTIFIKASI
// - Push token HP ini (tersimpan di Supabase) + salin token
// - Uji push jarak jauh (Expo Push API / expo.dev/notifications)
// - Notifikasi lokal: tes beberapa detik, pengingat harian, pengingat pesanan
// - Notifikasi terakhir yang diterima / diketuk (beserta payload-nya)
// =====================================================================
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    View,
} from "react-native";
import { GlassBackground, GlassFill } from "../components/Glass";
import { useNotifications } from "../constants/notificationcontext";
import { useOrders } from "../constants/ordercontext";
import { getPalette } from "../constants/palette";
import { useTheme } from "../constants/themecontext";
import {
    cancelDailyReminder,
    cancelOrderReminder,
    getActiveOrderReminders,
    getDailyReminderId,
    getScheduledCount,
    notificationsSupported,
    scheduleDailyReminder,
    scheduleTestNotification,
    sendExpoPush,
    type NotificationData,
} from "../services/notifications";

export default function NotificationsPage() {
  const { darkMode } = useTheme();
  const c = getPalette(darkMode);
  const { orders } = useOrders();
  const {
    expoPushToken,
    tokenError,
    registering,
    tokenSaved,
    register,
    lastNotification,
  } = useNotifications();

  const [dailyOn, setDailyOn] = useState(false);
  const [reminderIds, setReminderIds] = useState<string[]>([]);
  const [scheduledCount, setScheduledCount] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const latestOrder = orders[0];
  // Muatan yang mengarah ke pesanan terakhir (atau Beranda kalau belum ada pesanan)
  const latestOrderData: NotificationData = latestOrder
    ? { screen: "/orders/[id]", orderId: latestOrder.id }
    : { screen: "/" };

  // Baca ulang jadwal notifikasi yang aktif
  const reload = useCallback(async () => {
    if (!notificationsSupported) return;
    setDailyOn(!!(await getDailyReminderId()));
    setReminderIds(await getActiveOrderReminders());
    setScheduledCount(await getScheduledCount());
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // Jalankan aksi + tampilkan pesan hasilnya
  const run = async (key: string, action: () => Promise<string>) => {
    setBusy(key);
    setMessage("");
    try {
      setMessage(await action());
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(null);
      reload();
    }
  };

  const copyToken = () =>
    run("copy", async () => {
      if (!expoPushToken) return "Belum ada token.";
      await Clipboard.setStringAsync(expoPushToken);
      return "Token disalin. Tempel di expo.dev/notifications.";
    });

  const copyJson = () =>
    run("json", async () => {
      await Clipboard.setStringAsync(JSON.stringify(latestOrderData));
      return "Data JSON disalin. Tempel di kolom Data (JSON) di expo.dev/notifications.";
    });

  // Push jarak jauh ke HP ini sendiri lewat Expo Push API (HTTP POST)
  const sendSelfPush = () =>
    run("push", async () => {
      if (!expoPushToken) return "Daftarkan push token dulu.";
      await sendExpoPush([expoPushToken], {
        title: "Tes push KlikPrint 🚀",
        body: latestOrder
          ? `Ketuk untuk membuka ${latestOrder.code}.`
          : "Ketuk untuk kembali ke Beranda.",
        data: latestOrderData,
      });
      return "Push dikirim ke server Expo. Keluar ke Home Screen untuk melihat banner-nya.";
    });

  const testLocal = (withTarget: boolean) =>
    run(withTarget ? "local1" : "local2", async () => {
      const id = await scheduleTestNotification(5, {
        title: withTarget ? "Kabar pesanan 📦" : "Info KlikPrint",
        body: withTarget
          ? latestOrder
            ? `Ketuk untuk membuka ${latestOrder.code}.`
            : "Belum ada pesanan, ketuk ke Beranda."
          : "Notifikasi tanpa tujuan layar -> kembali ke Beranda.",
        data: withTarget ? latestOrderData : {},
      });
      return id
        ? "Notifikasi muncul 5 detik lagi. Coba keluar dari aplikasi lalu ketuk banner-nya."
        : "Izin notifikasi belum diberikan.";
    });

  const toggleDaily = (value: boolean) =>
    run("daily", async () => {
      if (value) {
        const id = await scheduleDailyReminder(9, 0);
        return id
          ? "Pengingat harian aktif setiap pukul 09.00."
          : "Izin notifikasi belum diberikan.";
      }
      await cancelDailyReminder();
      return "Pengingat harian dimatikan.";
    });

  const cancelReminder = (orderId: string) =>
    run("cancel-" + orderId, async () => {
      const ok = await cancelOrderReminder(orderId);
      return ok
        ? "Pengingat pesanan dibatalkan."
        : "Pengingat sudah tidak ada.";
    });

  const card = {
    backgroundColor: c.surface,
    boxShadow: c.shadow,
    borderWidth: 1,
    borderColor: c.border,
    overflow: "hidden" as const,
  };

  const Button = ({
    label,
    icon,
    onPress,
    busyKey,
    tone = "primary",
    disabled,
  }: {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    onPress: () => void;
    busyKey: string;
    tone?: "primary" | "soft";
    disabled?: boolean;
  }) => {
    const solid = tone === "primary";
    return (
      <Pressable
        onPress={onPress}
        disabled={disabled || busy !== null}
        style={[
          styles.button,
          {
            backgroundColor: solid ? c.primary : c.primarySoft,
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        {busy === busyKey ? (
          <ActivityIndicator
            size="small"
            color={solid ? c.onPrimary : c.primary}
          />
        ) : (
          <Ionicons
            name={icon}
            size={16}
            color={solid ? c.onPrimary : c.primary}
          />
        )}
        <Text
          style={[
            styles.buttonText,
            { color: solid ? c.onPrimary : c.primary },
          ]}
        >
          {label}
        </Text>
      </Pressable>
    );
  };

  if (!notificationsSupported) {
    return (
      <View style={styles.center}>
        <GlassBackground />
        <Ionicons name="notifications-off-outline" size={44} color={c.muted} />
        <Text style={[styles.title, { color: c.text, textAlign: "center" }]}>
          Notifikasi hanya di HP
        </Text>
        <Text style={[styles.muted, { color: c.muted, textAlign: "center" }]}>
          Buka KlikPrint lewat Expo Go di HP untuk mencoba fitur notifikasi.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <GlassBackground />
      <ScrollView contentContainerStyle={styles.content}>
        {message ? (
          <View
            style={[
              styles.toast,
              { backgroundColor: c.infoSoft, borderColor: c.border },
            ]}
          >
            <Ionicons name="information-circle" size={18} color={c.info} />
            <Text style={[styles.toastText, { color: c.text }]}>{message}</Text>
          </View>
        ) : null}

        {/* ---------- PUSH TOKEN ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={styles.cardHeader}>
            <Ionicons name="key-outline" size={18} color={c.primary} />
            <Text style={[styles.title, { color: c.text }]}>
              Push Token HP Ini
            </Text>
          </View>
          {registering ? (
            <ActivityIndicator
              color={c.primary}
              style={{ alignSelf: "flex-start" }}
            />
          ) : expoPushToken ? (
            <Text
              selectable
              style={[
                styles.token,
                { color: c.text, backgroundColor: c.surfaceAlt },
              ]}
            >
              {expoPushToken}
            </Text>
          ) : (
            <Text style={[styles.muted, { color: c.muted }]}>
              Belum ada token.
            </Text>
          )}
          <Text
            style={[
              styles.status,
              {
                color: tokenSaved ? c.success : tokenError ? c.danger : c.muted,
              },
            ]}
          >
            {tokenSaved
              ? "✓ Tersimpan di Supabase (tabel push_tokens)"
              : (tokenError ?? "Token belum disimpan.")}
          </Text>
          <View style={styles.row}>
            <Button
              label="Daftarkan Ulang"
              icon="refresh"
              onPress={register}
              busyKey="register"
            />
            <Button
              label="Salin Token"
              icon="copy-outline"
              onPress={copyToken}
              busyKey="copy"
              tone="soft"
              disabled={!expoPushToken}
            />
          </View>
        </View>

        {/* ---------- PUSH JARAK JAUH ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={styles.cardHeader}>
            <Ionicons name="cloud-upload-outline" size={18} color={c.primary} />
            <Text style={[styles.title, { color: c.text }]}>
              Uji Push Jarak Jauh
            </Text>
          </View>
          <Text style={[styles.muted, { color: c.muted }]}>
            Kirim lewat Expo Push API, atau buka expo.dev/notifications lalu
            tempel token & data JSON di bawah.
          </Text>
          <Text
            selectable
            style={[
              styles.token,
              { color: c.text, backgroundColor: c.surfaceAlt },
            ]}
          >
            {JSON.stringify(latestOrderData)}
          </Text>
          <View style={styles.row}>
            <Button
              label="Kirim ke HP Ini"
              icon="send"
              onPress={sendSelfPush}
              busyKey="push"
              disabled={!expoPushToken}
            />
            <Button
              label="Salin JSON"
              icon="code-slash"
              onPress={copyJson}
              busyKey="json"
              tone="soft"
            />
          </View>
        </View>

        {/* ---------- NOTIFIKASI LOKAL ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={styles.cardHeader}>
            <Ionicons name="alarm-outline" size={18} color={c.primary} />
            <Text style={[styles.title, { color: c.text }]}>
              Notifikasi Lokal
            </Text>
          </View>
          <View style={styles.row}>
            <Button
              label="Tes 5 dtk → Pesanan"
              icon="timer-outline"
              onPress={() => testLocal(true)}
              busyKey="local1"
            />
            <Button
              label="Tes 5 dtk → Beranda"
              icon="home-outline"
              onPress={() => testLocal(false)}
              busyKey="local2"
              tone="soft"
            />
          </View>

          <View style={[styles.switchRow, { borderColor: c.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: c.text }]}>
                Pengingat harian 09.00
              </Text>
              <Text style={[styles.muted, { color: c.muted }]}>
                Trigger DAILY, berulang setiap hari
              </Text>
            </View>
            <Switch
              value={dailyOn}
              onValueChange={toggleDaily}
              disabled={busy !== null}
            />
          </View>

          <Text style={[styles.label, { color: c.text, marginTop: 12 }]}>
            Pengingat pesanan aktif
          </Text>
          <Text style={[styles.muted, { color: c.muted }]}>
            Dijadwalkan 30 menit setelah pesanan dibuat, otomatis dibatalkan
            saat toko memproses pesanan.
          </Text>
          {reminderIds.length === 0 ? (
            <Text style={[styles.muted, { color: c.muted, marginTop: 6 }]}>
              Tidak ada.
            </Text>
          ) : (
            reminderIds.map((orderId) => {
              const order = orders.find((o) => o.id === orderId);
              return (
                <View
                  key={orderId}
                  style={[styles.reminderRow, { borderColor: c.border }]}
                >
                  <Text
                    style={[styles.label, { color: c.text, flex: 1 }]}
                    numberOfLines={1}
                  >
                    {order ? `${order.code} · ${order.title}` : orderId}
                  </Text>
                  <Pressable
                    onPress={() => cancelReminder(orderId)}
                    disabled={busy !== null}
                    hitSlop={8}
                  >
                    <Text style={[styles.cancel, { color: c.danger }]}>
                      Batalkan
                    </Text>
                  </Pressable>
                </View>
              );
            })
          )}
          <Text style={[styles.muted, { color: c.muted, marginTop: 10 }]}>
            Total notifikasi terjadwal di HP ini: {scheduledCount}
          </Text>
        </View>

        {/* ---------- NOTIFIKASI TERAKHIR ---------- */}
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={styles.cardHeader}>
            <Ionicons name="mail-unread-outline" size={18} color={c.primary} />
            <Text style={[styles.title, { color: c.text }]}>
              Notifikasi Terakhir
            </Text>
          </View>
          {lastNotification ? (
            <>
              <Text style={[styles.label, { color: c.text }]}>
                {lastNotification.title ?? "(tanpa judul)"}
              </Text>
              <Text style={[styles.muted, { color: c.muted }]}>
                {lastNotification.body}
              </Text>
              <Text style={[styles.status, { color: c.info }]}>
                Diterima via: {lastNotification.via} ·{" "}
                {new Date(lastNotification.receivedAt).toLocaleTimeString(
                  "id-ID",
                )}
              </Text>
              <Text
                selectable
                style={[
                  styles.token,
                  { color: c.text, backgroundColor: c.surfaceAlt },
                ]}
              >
                {JSON.stringify(lastNotification.data, null, 2)}
              </Text>
            </>
          ) : (
            <Text style={[styles.muted, { color: c.muted }]}>
              Belum ada notifikasi sejak aplikasi dibuka.
            </Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 8,
  },
  card: { borderRadius: 22, padding: 16, gap: 10 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontSize: 16, fontWeight: "800" },
  label: { fontSize: 14, fontWeight: "700" },
  muted: { fontSize: 13, lineHeight: 18 },
  status: { fontSize: 12, fontWeight: "600" },
  token: {
    fontSize: 12,
    padding: 10,
    borderRadius: 12,
    fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }),
  },
  row: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  button: {
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  buttonText: { fontSize: 13, fontWeight: "700" },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 12,
    marginTop: 4,
    borderTopWidth: 1,
  },
  reminderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  cancel: { fontSize: 13, fontWeight: "700" },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  toastText: { flex: 1, fontSize: 13 },
});
