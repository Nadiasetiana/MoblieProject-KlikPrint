// =====================================================================
// FITUR: PENGATURAN TOKO (khusus admin)
// Admin mengatur kecepatan cetak toko. Angka ini dipakai server untuk
// menghitung perkiraan selesai di kartu antrean pelanggan.
// =====================================================================
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { GlassBackground, GlassFill } from "../components/Glass";
import { useOrders } from "../constants/ordercontext";
import { getPalette, type Palette } from "../constants/palette";
import { useTheme } from "../constants/themecontext";
import { formatDuration } from "../services/queueApi";
import {
    DEFAULT_SHOP_SETTINGS,
    fetchShopSettings,
    previewMinutes,
    saveShopSettings,
    type ShopSettings,
} from "../services/shopSettingsApi";

type Field = {
  key: keyof ShopSettings;
  label: string;
  unit: "detik" | "menit";
  step: number;
  min: number;
  max: number;
  hint: string;
};

const FIELDS: Field[] = [
  {
    key: "prepMinutes",
    label: "Persiapan",
    unit: "menit",
    step: 1,
    min: 0,
    max: 30,
    hint: "Buka file, cek, atur printer (per pesanan)",
  },
  {
    key: "docBwSeconds",
    label: "Dokumen hitam putih",
    unit: "detik",
    step: 5,
    min: 5,
    max: 300,
    hint: "Per lembar",
  },
  {
    key: "docColorSeconds",
    label: "Dokumen berwarna",
    unit: "detik",
    step: 5,
    min: 5,
    max: 300,
    hint: "Per lembar",
  },
  {
    key: "photoSeconds",
    label: "Foto",
    unit: "detik",
    step: 5,
    min: 5,
    max: 600,
    hint: "Per lembar",
  },
  {
    key: "posterMinutes",
    label: "Poster",
    unit: "menit",
    step: 1,
    min: 1,
    max: 60,
    hint: "Per lembar",
  },
  {
    key: "bindingMinutes",
    label: "Jilid",
    unit: "menit",
    step: 1,
    min: 0,
    max: 60,
    hint: "Per pesanan",
  },
  {
    key: "laminatingMinutes",
    label: "Laminasi",
    unit: "menit",
    step: 1,
    min: 0,
    max: 60,
    hint: "Per pesanan",
  },
];

// Tombol - angka + (nilai dibatasi min..max)
function NumberStepper({
  value,
  onChange,
  field,
  c,
}: {
  value: number;
  onChange: (v: number) => void;
  field: Field;
  c: Palette;
}) {
  const change = (delta: number) =>
    onChange(Math.min(field.max, Math.max(field.min, value + delta)));
  return (
    <View style={[styles.stepper, { backgroundColor: c.surfaceAlt }]}>
      <Pressable
        style={[styles.stepButton, { backgroundColor: c.surface }]}
        onPress={() => change(-field.step)}
      >
        <Ionicons name="remove" size={16} color={c.text} />
      </Pressable>
      <Text style={[styles.stepValue, { color: c.text }]}>
        {value}
        <Text style={[styles.stepUnit, { color: c.muted }]}>
          {" "}
          {field.unit === "detik" ? "dtk" : "mnt"}
        </Text>
      </Text>
      <Pressable
        style={[styles.stepButton, { backgroundColor: c.primary }]}
        onPress={() => change(field.step)}
      >
        <Ionicons name="add" size={16} color={c.onPrimary} />
      </Pressable>
    </View>
  );
}

export default function ShopSettingsPage() {
  const router = useRouter();
  const { darkMode } = useTheme();
  const c = getPalette(darkMode);
  const { isAdmin } = useOrders();

  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SHOP_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    fetchShopSettings()
      .then(setSettings)
      .catch(() => {
        setIsError(true);
        setMessage(
          "Gagal memuat pengaturan. Pastikan supabase-shop-settings.sql sudah dijalankan.",
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const update = (key: keyof ShopSettings, value: number) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setMessage("");
  };

  const save = async () => {
    setSaving(true);
    setMessage("");
    try {
      await saveShopSettings(settings);
      setIsError(false);
      setMessage(
        "Tersimpan. Perkiraan antrean pelanggan langsung memakai angka baru.",
      );
    } catch (err) {
      setIsError(true);
      setMessage(
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan.",
      );
    } finally {
      setSaving(false);
    }
  };

  const card = {
    backgroundColor: c.surface,
    boxShadow: c.shadow,
    borderWidth: 1,
    borderColor: c.border,
    overflow: "hidden" as const,
  };

  if (!isAdmin) {
    return (
      <View style={styles.center}>
        <GlassBackground />
        <Ionicons name="lock-closed-outline" size={44} color={c.muted} />
        <Text style={[styles.title, { color: c.text, marginTop: 10 }]}>
          Khusus admin
        </Text>
        <Pressable onPress={() => router.back()} style={{ padding: 12 }}>
          <Text style={{ color: c.primary, fontWeight: "700" }}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <GlassBackground />
        <ActivityIndicator size="large" color={c.primary} />
      </View>
    );
  }

  // Contoh hasil hitungan supaya admin langsung paham efek angkanya
  const examples = [
    {
      label: "10 lbr dokumen hitam putih",
      minutes: previewMinutes(settings, "bw", 10),
    },
    {
      label: "10 lbr dokumen berwarna + jilid",
      minutes: previewMinutes(settings, "color", 10, true),
    },
    { label: "4 lbr foto", minutes: previewMinutes(settings, "photo", 4) },
    {
      label: "1 lbr poster + laminasi",
      minutes: previewMinutes(settings, "poster", 1, false, true),
    },
  ];

  return (
    <View style={{ flex: 1 }}>
      <GlassBackground />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, card]}>
          <GlassFill />
          <View style={styles.headRow}>
            <Ionicons name="speedometer-outline" size={20} color={c.primary} />
            <Text style={[styles.cardTitle, { color: c.text }]}>
              Kecepatan cetak toko
            </Text>
          </View>
          <Text style={[styles.hint, { color: c.muted, marginBottom: 8 }]}>
            Dipakai untuk menghitung perkiraan selesai di kartu antrean
            pelanggan.
          </Text>
          {FIELDS.map((field) => (
            <View
              key={field.key}
              style={[styles.fieldRow, { borderTopColor: c.border }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.fieldLabel, { color: c.text }]}>
                  {field.label}
                </Text>
                <Text style={[styles.hint, { color: c.muted }]}>
                  {field.hint}
                </Text>
              </View>
              <NumberStepper
                value={settings[field.key]}
                onChange={(v) => update(field.key, v)}
                field={field}
                c={c}
              />
            </View>
          ))}
        </View>

        <View style={[styles.card, card]}>
          <GlassFill />
          <Text style={[styles.cardTitle, { color: c.text, marginBottom: 8 }]}>
            Contoh perkiraan
          </Text>
          {examples.map((ex) => (
            <View key={ex.label} style={styles.exampleRow}>
              <Text style={[styles.hint, { color: c.muted, flex: 1 }]}>
                {ex.label}
              </Text>
              <Text style={[styles.exampleValue, { color: c.text }]}>
                {formatDuration(ex.minutes)}
              </Text>
            </View>
          ))}
          <Text style={[styles.hint, { color: c.muted, marginTop: 8 }]}>
            Pelanggan menunggu = total perkiraan semua pesanan aktif di depannya
            + pesanannya sendiri.
          </Text>
        </View>

        {message ? (
          <Text
            style={[styles.message, { color: isError ? c.danger : c.success }]}
          >
            {message}
          </Text>
        ) : null}

        <Pressable
          style={[
            styles.saveButton,
            { backgroundColor: c.primary },
            saving && { opacity: 0.6 },
          ]}
          onPress={save}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={c.onPrimary} />
          ) : (
            <>
              <Ionicons name="save-outline" size={18} color={c.onPrimary} />
              <Text style={[styles.saveText, { color: c.onPrimary }]}>
                Simpan Pengaturan
              </Text>
            </>
          )}
        </Pressable>
        <Pressable
          style={{ padding: 14, alignItems: "center" }}
          onPress={() => setSettings(DEFAULT_SHOP_SETTINGS)}
        >
          <Text style={{ color: c.muted, fontWeight: "700" }}>
            Kembalikan ke angka bawaan
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  title: { fontSize: 17, fontWeight: "800" },
  card: { borderRadius: 20, padding: 16, marginBottom: 14 },
  headRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  cardTitle: { fontSize: 15, fontWeight: "800" },
  hint: { fontSize: 12, marginTop: 2 },
  fieldRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  fieldLabel: { fontSize: 14, fontWeight: "700" },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    padding: 4,
    borderRadius: 12,
  },
  stepButton: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  stepValue: {
    fontSize: 15,
    fontWeight: "800",
    minWidth: 70,
    textAlign: "center",
  },
  stepUnit: { fontSize: 11, fontWeight: "600" },
  exampleRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 5,
    gap: 10,
  },
  exampleValue: { fontSize: 14, fontWeight: "800" },
  message: { fontSize: 13, textAlign: "center", marginBottom: 10 },
  saveButton: {
    flexDirection: "row",
    gap: 8,
    padding: 15,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: { fontWeight: "800", fontSize: 15 },
});
