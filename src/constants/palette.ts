import type { OrderStatus } from "../data/service";

// =====================================================================
// DESIGN SYSTEM KLIKPRINT – gaya kaca (glass) iOS, warna cream & navy
// Semua warna diambil dari sini, jadi tampilan konsisten di setiap layar
// dan dark mode cukup diatur di satu tempat.
// =====================================================================
export type Palette = {
  bg: string; // warna dasar halaman (di belakang efek kaca)
  surface: string; // kartu kaca (transparan)
  surfaceAlt: string; // kartu sekunder / input
  border: string; // garis tepi kaca (pantulan cahaya)
  text: string;
  muted: string; // teks sekunder
  primary: string; // warna utama (tombol, link, ikon aktif)
  primarySoft: string; // latar lembut untuk ikon & chip
  onPrimary: string; // teks di atas warna utama
  hero: string; // latar header
  heroMuted: string; // teks sekunder di atas header
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  shadow: string; // bayangan kartu (CSS box-shadow)
  blobs: string[]; // warna gumpalan cahaya di latar (efek kaca)
  dark: boolean;
};

// ---------- LIGHT: cream + navy ----------
const light: Palette = {
  bg: "#F4ECDD",
  surface: "rgba(255, 251, 243, 0.55)",
  surfaceAlt: "rgba(255, 255, 255, 0.55)",
  border: "rgba(255, 255, 255, 0.85)",
  text: "#14213D",
  muted: "#6E6A61",
  primary: "#14213D",
  primarySoft: "rgba(20, 33, 61, 0.08)",
  onPrimary: "#FBF5EA",
  hero: "#14213D",
  heroMuted: "#D8CCB4",
  success: "#2F7A4D",
  successSoft: "rgba(47, 122, 77, 0.12)",
  warning: "#9A6512",
  warningSoft: "rgba(201, 145, 52, 0.16)",
  danger: "#B42318",
  dangerSoft: "rgba(180, 35, 24, 0.10)",
  info: "#28477D",
  infoSoft: "rgba(40, 71, 125, 0.10)",
  shadow: "0px 10px 30px rgba(20, 33, 61, 0.10)",
  blobs: [
    "rgba(20, 33, 61, 0.22)",
    "rgba(214, 178, 120, 0.55)",
    "rgba(120, 150, 200, 0.30)",
  ],
  dark: false,
};

// ---------- DARK: navy + cream ----------
const dark: Palette = {
  bg: "#0D1527",
  surface: "rgba(255, 255, 255, 0.07)",
  surfaceAlt: "rgba(255, 255, 255, 0.06)",
  border: "rgba(255, 255, 255, 0.14)",
  text: "#F4ECDD",
  muted: "#A8A194",
  primary: "#F1E3C6",
  primarySoft: "rgba(241, 227, 198, 0.12)",
  onPrimary: "#14213D",
  hero: "#16223D",
  heroMuted: "#C9BDA6",
  success: "#7BD39A",
  successSoft: "rgba(123, 211, 154, 0.12)",
  warning: "#E8B65C",
  warningSoft: "rgba(232, 182, 92, 0.13)",
  danger: "#F08A80",
  dangerSoft: "rgba(240, 138, 128, 0.12)",
  info: "#9DB8EC",
  infoSoft: "rgba(157, 184, 236, 0.12)",
  shadow: "0px 10px 30px rgba(0, 0, 0, 0.35)",
  blobs: [
    "rgba(241, 227, 198, 0.16)",
    "rgba(70, 105, 175, 0.45)",
    "rgba(214, 178, 120, 0.18)",
  ],
  dark: true,
};

export const getPalette = (darkMode: boolean): Palette =>
  darkMode ? dark : light;

// Warna chip status pesanan: latar lembut + teks tegas (kontras lebih baik)
export const getStatusStyle = (status: OrderStatus, c: Palette) => {
  if (status === "selesai")
    return {
      bg: c.successSoft,
      fg: c.success,
      icon: "checkmark-done" as const,
      label: "Selesai",
    };
  if (status === "siap")
    return {
      bg: c.successSoft,
      fg: c.success,
      icon: "bag-check" as const,
      label: "Siap diambil",
    };
  if (status === "dicetak")
    return {
      bg: c.infoSoft,
      fg: c.info,
      icon: "print" as const,
      label: "Dicetak",
    };
  if (status === "dibatalkan")
    return {
      bg: c.dangerSoft,
      fg: c.danger,
      icon: "close-circle" as const,
      label: "Dibatalkan",
    };
  return {
    bg: c.warningSoft,
    fg: c.warning,
    icon: "time" as const,
    label: "Menunggu",
  };
};

// "Niken Nur Faizah" -> "NF"
export const getInitials = (name: string): string =>
  name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "K";
