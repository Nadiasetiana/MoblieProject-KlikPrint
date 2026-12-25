// =====================================================================
// EFEK KACA (GLASS) ala iOS
// - GlassBackground : latar cream/navy dengan gumpalan cahaya lembut
// - GlassFill       : lapisan blur di dalam kartu (pakai expo-blur, hanya di HP)
// =====================================================================
import { BlurView } from "expo-blur";
import { Platform, StyleSheet, View } from "react-native";
import { getPalette } from "../constants/palette";
import { useTheme } from "../constants/themecontext";

// Satu gumpalan cahaya: lingkaran bertumpuk yang makin kecil,
// sehingga terlihat seperti gradasi radial yang lembut (tanpa library gradient)
function Blob({
  color,
  size,
  top,
  left,
}: {
  color: string;
  size: number;
  top: number | string;
  left: number | string;
}) {
  // WEB: cukup 1 lingkaran + CSS blur (ringan untuk browser)
  if (Platform.OS === "web") {
    return (
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: top as number,
          left: left as number,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          filter: "blur(60px)",
        }}
      />
    );
  }

  // HP: 16 lingkaran dari besar ke kecil -> gradasi halus dari tepi ke tengah
  const rings = Array.from({ length: 16 }, (_, i) => 1 - i * 0.058);
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: top as number,
        left: left as number,
        width: size,
        height: size,
      }}
    >
      {rings.map((scale) => (
        <View
          key={scale}
          style={{
            position: "absolute",
            width: size * scale,
            height: size * scale,
            borderRadius: (size * scale) / 2,
            top: (size - size * scale) / 2,
            left: (size - size * scale) / 2,
            backgroundColor: color,
            opacity: 0.22,
          }}
        />
      ))}
    </View>
  );
}

// Latar halaman: taruh sebagai anak PERTAMA di setiap layar
export function GlassBackground() {
  const { darkMode } = useTheme();
  const c = getPalette(darkMode);
  return (
    <View pointerEvents="none" style={[styles.fill, { backgroundColor: c.bg }]}>
      <Blob color={c.blobs[0]} size={420} top={-140} left={-160} />
      <Blob color={c.blobs[1]} size={380} top={260} left={140} />
      <Blob color={c.blobs[2]} size={340} top={620} left={-120} />
    </View>
  );
}

// Lapisan kaca buram: taruh sebagai anak PERTAMA di dalam kartu
// (kartunya wajib punya overflow: "hidden" dan borderRadius)
export function GlassFill() {
  const { darkMode } = useTheme();
  // Di browser, blur di banyak kartu membuat halaman berat (lemot),
  // jadi di web kartu cukup memakai warna transparan dari palette.
  if (Platform.OS === "web") return null;
  return (
    <BlurView
      pointerEvents="none"
      intensity={darkMode ? 35 : 50}
      tint={darkMode ? "dark" : "light"}
      style={styles.fill}
    />
  );
}

const styles = StyleSheet.create({
  fill: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});
