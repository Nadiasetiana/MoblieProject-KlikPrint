// =====================================================================
// MODUL 6: PENGATURAN APLIKASI
// - Akun      : nama, email, peran, keluar
// - Notifikasi: izin HP, kabar status (push), konfirmasi pesanan, pengingat
//               pesanan, pengingat harian dengan jam yang dipilih sendiri
// - Tampilan  : mode gelap & halaman tema
// - Tentang   : versi aplikasi
// Semua pilihan notifikasi disimpan di HP (SecureStore) lewat notificationPrefs.
// =====================================================================
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { GlassBackground, GlassFill } from "../components/Glass";
import TimeStepper from "../components/TimeStepper";
import { useAuth } from "../constants/authcontext";
import { useNotifications } from "../constants/notificationcontext";
import { useOrders } from "../constants/ordercontext";
import { getInitials, getPalette } from "../constants/palette";
import { useTheme } from "../constants/themecontext";
import {
  getBiometricSupport,
  setAppLock,
  useAppLockEnabled,
} from "../services/biometric"; // FITUR KUNCI APLIKASI
import {
  DEFAULT_PREFS,
  formatTime,
  loadPrefs,
  savePrefs,
  type NotificationPrefs,
} from "../services/notificationPrefs";
import {
  cancelDailyReminder,
  ensureNotificationPermission,
  getPermissionState,
  notificationsSupported,
  scheduleDailyReminder,
  type PermissionState,
} from "../services/notifications";

const REMINDER_OPTIONS = [15, 30, 60]; // menit

export default function SettingsPage() {
  const router = useRouter();
  const { darkMode, toggleTheme } = useTheme();
  const c = getPalette(darkMode);

  // FITUR KUNCI APLIKASI
  const lockEnabled = useAppLockEnabled();
  const [lockLabel, setLockLabel] = useState("Sidik jari");
  const [lockNote, setLockNote] = useState("");
  const [lockBusy, setLockBusy] = useState(false);
  useEffect(() => {
    getBiometricSupport()
      .then((s) => {
        setLockLabel(s.label);
        if (!s.ok) setLockNote(s.reason ?? "");
      })
      .catch(() => {});
  }, []);
  const toggleLock = async (v: boolean) => {
    setLockBusy(true);
    try {
      setLockNote(await setAppLock(v));
    } catch (err) {
      setLockNote(
        err instanceof Error ? err.message : "Gagal mengubah kunci aplikasi.",
      );
    } finally {
      setLockBusy(false);
    }
  };
  const { user, signOut } = useAuth();
  const { isAdmin } = useOrders();
  const {
    statusPushEnabled,
    setStatusPushEnabled,
    tokenSaved,
    tokenError,
    registering,
  } = useNotifications();

  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [permission, setPermission] = useState<PermissionState>("undetermined");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const displayName = String(
    user?.user_metadata?.full_name ?? user?.email ?? "Pengguna",
  );
  const version = Constants.expoConfig?.version ?? "1.0.0";

  // Baca pengaturan tersimpan + status izin HP
  const reload = useCallback(async () => {
    setPrefs(await loadPrefs());
    setPermission(await getPermissionState());
  }, []);

  useEffect(() => {
    reload();
    // Kembali dari Pengaturan HP -> cek ulang izin
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") reload();
    });
    return () => sub.remove();
  }, [reload]);

  // Jalankan aksi + tampilkan hasilnya di kotak pesan
  const run = async (key: string, action: () => Promise<string | void>) => {
    setBusy(key);
    setMessage("");
    try {
      const result = await action();
      if (result) setMessage(result);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusy(null);
      reload();
    }
  };

  const update = (patch: Partial<NotificationPrefs>) =>
    savePrefs(patch).then((next) => {
      setPrefs(next);
      return next;
    });

  // ---------- Izin ----------
  const askPermission = () =>
    run("perm", async () => {
      if (permission === "blocked") {
        await Linking.openSettings();
        return;
      }
      const ok = await ensureNotificationPermission();
      return ok
        ? "Izin notifikasi diberikan."
        : "Izin notifikasi belum diberikan.";
    });

  // ---------- Pengingat harian ----------
  const toggleDaily = (enabled: boolean) =>
    run("daily", async () => {
      if (enabled) {
        const id = await scheduleDailyReminder(
          prefs.dailyHour,
          prefs.dailyMinute,
        );
        if (!id) return "Izin notifikasi belum diberikan.";
        await update({ dailyEnabled: true });
        return `Pengingat harian aktif setiap pukul ${formatTime(prefs.dailyHour, prefs.dailyMinute)}.`;
      }
      await cancelDailyReminder();
      await update({ dailyEnabled: false });
      return "Pengingat harian dimatikan.";
    });

  // Jam diubah -> simpan, dan jadwalkan ulang kalau sedang aktif (identifier sama, tidak dobel)
  const changeDailyTime = (hour: number, minute: number) => {
    setPrefs((p) => ({ ...p, dailyHour: hour, dailyMinute: minute }));
    savePrefs({ dailyHour: hour, dailyMinute: minute }).then((next) => {
      if (next.dailyEnabled)
        scheduleDailyReminder(hour, minute).catch(() => {});
    });
  };

  // ---------- Kabar status pesanan (push) ----------
  const toggleStatusPush = (enabled: boolean) =>
    run("push", async () => {
      await setStatusPushEnabled(enabled);
      return enabled
        ? "Kabar status pesanan aktif. Token HP ini disimpan di Supabase."
        : "Kabar status pesanan dimatikan. Token HP ini dihapus dari Supabase.";
    });

  const handleSignOut = () =>
    run("logout", async () => {
      await signOut(); // route guard otomatis mengarahkan ke halaman login
    });

  const card = {
    backgroundColor: c.surface,
    boxShadow: c.shadow,
    borderWidth: 1,
    borderColor: c.border,
    overflow: "hidden" as const,
  };

  const permissionLabel: Record<
    PermissionState,
    { text: string; color: string }
  > = {
    granted: { text: "Diizinkan", color: c.success },
    undetermined: { text: "Belum diminta", color: c.warning },
    blocked: { text: "Diblokir di Pengaturan HP", color: c.danger },
    unsupported: { text: "Tidak tersedia di web", color: c.muted },
  };

  // Satu baris pengaturan dengan saklar
  const SwitchRow = ({
    icon,
    title,
    desc,
    value,
    onChange,
    busyKey,
    disabled,
  }: {
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    desc: string;
    value: boolean;
    onChange: (v: boolean) => void;
    busyKey?: string;
    disabled?: boolean;
  }) => (
    <View style={[styles.row, { borderColor: c.border }]}>
      <View style={[styles.rowIcon, { backgroundColor: c.primarySoft }]}>
        <Ionicons name={icon} size={17} color={c.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, { color: c.text }]}>{title}</Text>
        <Text style={[styles.rowDesc, { color: c.muted }]}>{desc}</Text>
      </View>
      {busyKey && busy === busyKey ? (
        <ActivityIndicator color={c.primary} />
      ) : (
        <Switch
          value={value}
          onValueChange={onChange}
          disabled={disabled || busy !== null}
        />
      )}
    </View>
  );

  // Satu baris pengaturan yang membuka layar lain
  const LinkRow = ({
    icon,
    title,
    desc,
    onPress,
  }: {
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    desc: string;
    onPress: () => void;
  }) => (
    <Pressable
      style={[styles.row, { borderColor: c.border }]}
      onPress={onPress}
    >
      <View style={[styles.rowIcon, { backgroundColor: c.primarySoft }]}>
        <Ionicons name={icon} size={17} color={c.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, { color: c.text }]}>{title}</Text>
        <Text style={[styles.rowDesc, { color: c.muted }]}>{desc}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.muted} />
    </Pressable>
  );

  const perm = permissionLabel[permission];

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

        {/* ---------- AKUN ---------- */}
        <Text style={[styles.section, { color: c.muted }]}>AKUN</Text>
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={styles.profile}>
            <View style={[styles.avatar, { backgroundColor: c.primary }]}>
              <Text style={[styles.avatarText, { color: c.onPrimary }]}>
                {getInitials(displayName)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
                {displayName}
              </Text>
              <Text
                style={[styles.rowDesc, { color: c.muted }]}
                numberOfLines={1}
              >
                {user?.email}
              </Text>
            </View>
            <Text
              style={[
                styles.role,
                {
                  backgroundColor: isAdmin ? c.warningSoft : c.successSoft,
                  color: isAdmin ? c.warning : c.success,
                },
              ]}
            >
              {isAdmin ? "ADMIN" : "PELANGGAN"}
            </Text>
          </View>
          <Pressable
            style={[styles.logout, { backgroundColor: c.dangerSoft }]}
            onPress={handleSignOut}
            disabled={busy !== null}
          >
            {busy === "logout" ? (
              <ActivityIndicator color={c.danger} />
            ) : (
              <>
                <Ionicons name="log-out-outline" size={18} color={c.danger} />
                <Text style={[styles.logoutText, { color: c.danger }]}>
                  Keluar
                </Text>
              </>
            )}
          </Pressable>
        </View>

        {/* ---------- NOTIFIKASI ---------- */}
        <Text style={[styles.section, { color: c.muted }]}>NOTIFIKASI</Text>
        {!notificationsSupported ? (
          <View style={[styles.card, card]}>
            <GlassFill />
            <Text style={[styles.rowDesc, { color: c.muted }]}>
              Pengaturan notifikasi hanya tersedia di HP (Expo Go). Versi web
              tidak bisa menerima notifikasi.
            </Text>
          </View>
        ) : (
          <View style={[styles.card, card]}>
            <GlassFill />
            {/* Izin HP */}
            <View style={[styles.row, { borderColor: c.border }]}>
              <View
                style={[styles.rowIcon, { backgroundColor: c.primarySoft }]}
              >
                <Ionicons
                  name="shield-checkmark-outline"
                  size={17}
                  color={c.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: c.text }]}>
                  Izin notifikasi HP
                </Text>
                <Text style={[styles.rowDesc, { color: perm.color }]}>
                  {perm.text}
                </Text>
              </View>
              {permission !== "granted" ? (
                <Pressable
                  style={[styles.smallButton, { backgroundColor: c.primary }]}
                  onPress={askPermission}
                  disabled={busy !== null}
                >
                  <Text
                    style={[styles.smallButtonText, { color: c.onPrimary }]}
                  >
                    {permission === "blocked" ? "Buka Pengaturan" : "Izinkan"}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <SwitchRow
              icon="cloud-download-outline"
              title={isAdmin ? "Kabar pesanan baru" : "Kabar status pesanan"}
              desc={
                isAdmin
                  ? "Push dari server saat pelanggan membuat pesanan"
                  : `Push dari toko: dicetak, siap, diambil, dibatalkan${statusPushEnabled ? (tokenSaved ? " · token tersimpan" : registering ? " · menyimpan token…" : tokenError ? ` · ${tokenError}` : "") : ""}`
              }
              value={statusPushEnabled}
              onChange={toggleStatusPush}
              busyKey="push"
            />

            {!isAdmin ? (
              <>
                <SwitchRow
                  icon="receipt-outline"
                  title="Konfirmasi pesanan dibuat"
                  desc={'Notifikasi lokal "Pesanan diterima" setelah memesan'}
                  value={prefs.orderCreated}
                  onChange={(v) => update({ orderCreated: v })}
                />
                <SwitchRow
                  icon="hourglass-outline"
                  title="Pengingat pesanan belum diproses"
                  desc={`Muncul ${prefs.reminderMinutes} menit setelah memesan, batal otomatis saat toko memproses`}
                  value={prefs.orderReminder}
                  onChange={(v) => update({ orderReminder: v })}
                />
                {prefs.orderReminder ? (
                  <View style={styles.chips}>
                    {REMINDER_OPTIONS.map((m) => {
                      const active = prefs.reminderMinutes === m;
                      return (
                        <Pressable
                          key={m}
                          onPress={() => update({ reminderMinutes: m })}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active
                                ? c.primary
                                : c.surfaceAlt,
                              borderColor: active ? c.primary : c.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              { color: active ? c.onPrimary : c.text },
                            ]}
                          >
                            {m} menit
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </>
            ) : null}

            {/* Pengingat harian dengan jam yang dipilih sendiri */}
            <SwitchRow
              icon="alarm-outline"
              title="Pengingat harian"
              desc={
                prefs.dailyEnabled
                  ? `Aktif setiap hari pukul ${formatTime(prefs.dailyHour, prefs.dailyMinute)}`
                  : "Mati · pilih jam lalu nyalakan"
              }
              value={prefs.dailyEnabled}
              onChange={toggleDaily}
              busyKey="daily"
            />
            <TimeStepper
              hour={prefs.dailyHour}
              minute={prefs.dailyMinute}
              onChange={changeDailyTime}
              c={c}
              disabled={busy !== null}
            />
            <Text style={[styles.hint, { color: c.muted }]}>
              Atur jam kapan kamu mau diingatkan, misalnya jam pulang kuliah
              untuk mengambil cetakan.
            </Text>

            <LinkRow
              icon="notifications-outline"
              title="Pusat Notifikasi"
              desc="Lihat push token & uji coba notifikasi"
              onPress={() => router.push("/notifications")}
            />
          </View>
        )}

        {/* ---------- TAMPILAN ---------- */}
        <Text style={[styles.section, { color: c.muted }]}>TAMPILAN</Text>
        <View style={[styles.card, card]}>
          <GlassFill />
          <SwitchRow
            icon={darkMode ? "moon" : "sunny"}
            title="Mode gelap"
            desc={darkMode ? "Tampilan gelap aktif" : "Tampilan terang aktif"}
            value={darkMode}
            onChange={toggleTheme}
          />
          <LinkRow
            icon="color-palette-outline"
            title="Tema aplikasi"
            desc="Lihat pratinjau tema terang & gelap"
            onPress={() => router.push("/theme")}
          />
        </View>

        {/* ---------- FITUR KUNCI APLIKASI ---------- */}
        <Text style={[styles.section, { color: c.muted }]}>KEAMANAN</Text>
        <View style={[styles.card, card]}>
          <GlassFill />
          <SwitchRow
            icon="finger-print"
            title={`Kunci dengan ${lockLabel}`}
            desc={
              lockNote ||
              (lockEnabled
                ? "Aplikasi meminta verifikasi saat dibuka"
                : "Lindungi pesananmu dari orang lain")
            }
            value={!!lockEnabled}
            onChange={toggleLock}
            disabled={lockBusy || Platform.OS === "web"}
          />
        </View>

        {/* ---------- TENTANG ---------- */}
        <Text style={[styles.section, { color: c.muted }]}>TENTANG</Text>
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={[styles.row, { borderColor: c.border }]}>
            <View style={[styles.rowIcon, { backgroundColor: c.primarySoft }]}>
              <Ionicons name="print-outline" size={17} color={c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: c.text }]}>
                KlikPrint
              </Text>
              <Text style={[styles.rowDesc, { color: c.muted }]}>
                Versi {version} · Praktikum Pemrograman Mobile
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  section: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginTop: 14,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: { borderRadius: 22, paddingHorizontal: 14, paddingVertical: 6 },
  profile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontWeight: "800", fontSize: 16 },
  name: { fontSize: 16, fontWeight: "800" },
  role: {
    fontSize: 10,
    fontWeight: "800",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: "hidden",
    letterSpacing: 0.5,
  },
  logout: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    borderRadius: 14,
    marginVertical: 8,
  },
  logoutText: { fontWeight: "800", fontSize: 14 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: { fontSize: 14, fontWeight: "700" },
  rowDesc: { fontSize: 12, lineHeight: 17, marginTop: 1 },
  smallButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  smallButtonText: { fontSize: 12, fontWeight: "800" },
  chips: { flexDirection: "row", gap: 8, paddingVertical: 10, paddingLeft: 46 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
  },
  chipText: { fontSize: 12, fontWeight: "700" },
  hint: { fontSize: 12, textAlign: "center", marginTop: 8, marginBottom: 6 },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 6,
  },
  toastText: { flex: 1, fontSize: 13 },
});
