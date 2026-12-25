import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { GlassBackground, GlassFill } from "../components/Glass";
import { getPalette } from "../constants/palette";
import { useTheme } from "../constants/themecontext";

export default function ThemePage() {
  const { darkMode, toggleTheme } = useTheme();
  const router = useRouter();
  const c = getPalette(darkMode);

  // Kartu pilihan tema; toggleTheme() hanya dipanggil kalau memilih tema yang berbeda
  const options = [
    {
      dark: false,
      title: "Light Mode",
      desc: "Terang dan bersih untuk siang hari",
      icon: "sunny" as const,
    },
    {
      dark: true,
      title: "Dark Mode",
      desc: "Nyaman di mata saat malam",
      icon: "moon" as const,
    },
  ];

  return (
    <View style={styles.container}>
      <GlassBackground />
      <Text style={[styles.title, { color: c.text }]}>Tampilan</Text>
      <Text style={[styles.description, { color: c.muted }]}>
        Pilih tampilan yang nyaman untuk aplikasi KlikPrint.
      </Text>

      {options.map((option) => {
        const active = option.dark === darkMode;
        const preview = getPalette(option.dark);
        return (
          <Pressable
            key={option.title}
            style={[
              styles.card,
              {
                backgroundColor: c.surface,
                borderColor: active ? c.primary : c.border,
                boxShadow: c.shadow,
                overflow: "hidden",
              },
            ]}
            onPress={() => (active ? null : toggleTheme())}
          >
            <GlassFill />
            {/* Pratinjau mini tema */}
            <View style={[styles.preview, { backgroundColor: preview.bg }]}>
              <View
                style={[styles.previewHero, { backgroundColor: preview.hero }]}
              />
              <View
                style={[
                  styles.previewLine,
                  { backgroundColor: preview.surface },
                ]}
              />
              <View
                style={[
                  styles.previewLine,
                  { backgroundColor: preview.surface, width: "60%" },
                ]}
              />
            </View>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <View style={styles.titleRow}>
                <Ionicons name={option.icon} size={18} color={c.primary} />
                <Text style={[styles.optionTitle, { color: c.text }]}>
                  {option.title}
                </Text>
              </View>
              <Text style={[styles.optionDesc, { color: c.muted }]}>
                {option.desc}
              </Text>
            </View>
            <Ionicons
              name={active ? "checkmark-circle" : "ellipse-outline"}
              size={24}
              color={active ? c.primary : c.border}
            />
          </Pressable>
        );
      })}

      <Pressable
        style={[styles.button, { backgroundColor: c.primary }]}
        onPress={() => router.back()}
      >
        <Text style={[styles.buttonText, { color: c.onPrimary }]}>Selesai</Text>
      </Pressable>
      <Pressable
        style={styles.secondaryButton}
        onPress={() => router.replace("/")}
      >
        <Text style={[styles.secondaryText, { color: c.primary }]}>
          Kembali ke Home
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  title: { fontSize: 26, fontWeight: "800", marginTop: 8 },
  description: { fontSize: 14, lineHeight: 20, marginTop: 4, marginBottom: 20 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    marginBottom: 12,
  },
  preview: {
    width: 64,
    height: 80,
    borderRadius: 12,
    padding: 6,
    gap: 5,
    overflow: "hidden",
  },
  previewHero: { height: 24, borderRadius: 6 },
  previewLine: { height: 12, borderRadius: 4 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  optionTitle: { fontSize: 16, fontWeight: "800" },
  optionDesc: { fontSize: 13, marginTop: 4 },
  button: {
    padding: 15,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 12,
  },
  buttonText: { fontWeight: "800", fontSize: 15 },
  secondaryButton: { padding: 14, alignItems: "center" },
  secondaryText: { fontWeight: "700" },
});
