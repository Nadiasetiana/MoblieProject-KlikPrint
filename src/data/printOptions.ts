// =====================================================================
// FITUR: OPSI CETAK + HARGA OTOMATIS
// Setiap layanan punya beberapa kelompok opsi (ukuran, warna, sisi, finishing).
// Harga dihitung dari:
//   harga per lembar = harga dasar layanan + tambahan opsi "per lembar"
//   subtotal         = harga per lembar x jumlah lembar + tambahan opsi "per pesanan"
// Ubah angka di sini kalau harga toko berubah.
// =====================================================================
import type { Service, ServiceType } from "./service";

export interface OptionChoice {
  id: string;
  label: string;
  extra: number; // tambahan harga (0 = sudah termasuk harga dasar)
}

export interface OptionGroup {
  key: string;
  label: string;
  per: "lembar" | "pesanan"; // tambahan dihitung per lembar atau sekali per pesanan
  choices: OptionChoice[]; // pilihan pertama = pilihan bawaan
}

// Pilihan yang sedang dipilih: { paper: "a4", color: "bw", ... }
export type Selection = Record<string, string>;

export const PRINT_OPTIONS: Record<ServiceType, OptionGroup[]> = {
  dokumen: [
    {
      key: "paper",
      label: "Ukuran kertas",
      per: "lembar",
      choices: [
        { id: "a4", label: "A4", extra: 0 },
        { id: "f4", label: "F4", extra: 100 },
        { id: "a3", label: "A3", extra: 1000 },
      ],
    },
    {
      key: "color",
      label: "Warna",
      per: "lembar",
      choices: [
        { id: "bw", label: "Hitam putih", extra: 0 },
        { id: "color", label: "Berwarna", extra: 1000 },
      ],
    },
    {
      key: "sides",
      label: "Sisi cetak",
      per: "lembar",
      choices: [
        { id: "single", label: "1 sisi", extra: 0 },
        { id: "double", label: "Bolak-balik", extra: 300 },
      ],
    },
    {
      key: "finishing",
      label: "Finishing",
      per: "pesanan",
      choices: [
        { id: "none", label: "Tanpa", extra: 0 },
        { id: "staples", label: "Staples", extra: 1000 },
        { id: "tape", label: "Jilid lakban", extra: 3000 },
        { id: "spiral", label: "Jilid spiral", extra: 7000 },
      ],
    },
  ],
  foto: [
    {
      key: "size",
      label: "Ukuran foto",
      per: "lembar",
      choices: [
        { id: "2r", label: "2R", extra: 0 },
        { id: "3r", label: "3R", extra: 1000 },
        { id: "4r", label: "4R", extra: 1500 },
        { id: "10r", label: "10R", extra: 7500 },
      ],
    },
    {
      key: "paper",
      label: "Jenis kertas",
      per: "lembar",
      choices: [
        { id: "glossy", label: "Glossy", extra: 0 },
        { id: "doff", label: "Doff", extra: 500 },
      ],
    },
  ],
  poster: [
    {
      key: "size",
      label: "Ukuran poster",
      per: "lembar",
      choices: [
        { id: "a3", label: "A3", extra: 0 },
        { id: "a2", label: "A2", extra: 15000 },
        { id: "a1", label: "A1", extra: 35000 },
      ],
    },
    {
      key: "material",
      label: "Bahan",
      per: "lembar",
      choices: [
        { id: "artpaper", label: "Art paper", extra: 0 },
        { id: "albatros", label: "Albatros", extra: 10000 },
      ],
    },
    {
      key: "finishing",
      label: "Laminasi",
      per: "lembar",
      choices: [
        { id: "none", label: "Tanpa", extra: 0 },
        { id: "doff", label: "Laminasi doff", extra: 5000 },
      ],
    },
  ],
};

export const getOptionGroups = (type: ServiceType): OptionGroup[] =>
  PRINT_OPTIONS[type] ?? [];

// Pilihan bawaan = pilihan pertama di setiap kelompok
export const defaultSelection = (type: ServiceType): Selection =>
  Object.fromEntries(
    getOptionGroups(type).map((g) => [g.key, g.choices[0].id]),
  );

const findChoice = (group: OptionGroup, selection: Selection): OptionChoice =>
  group.choices.find((ch) => ch.id === selection[group.key]) ??
  group.choices[0];

export interface PriceBreakdown {
  unitPrice: number; // harga per lembar setelah opsi
  perOrderExtra: number; // tambahan sekali per pesanan (mis. jilid)
  subtotal: number; // sebelum promo
  summary: string; // "A4 · Berwarna · Bolak-balik · Jilid spiral"
}

// Fungsi utama: hitung harga dari layanan + opsi + jumlah lembar
export function calculatePrice(
  service: Service,
  selection: Selection,
  sheets: number,
): PriceBreakdown {
  let unitPrice = service.price;
  let perOrderExtra = 0;
  const labels: string[] = [];

  for (const group of getOptionGroups(service.type)) {
    const choice = findChoice(group, selection);
    if (group.per === "lembar") unitPrice += choice.extra;
    else perOrderExtra += choice.extra;
    // "Tanpa" tidak perlu ditulis di ringkasan
    if (choice.id !== "none") labels.push(choice.label);
  }

  return {
    unitPrice,
    perOrderExtra,
    subtotal: unitPrice * sheets + perOrderExtra,
    summary: labels.join(" · "),
  };
}

// Label tambahan harga untuk tombol pilihan: "+Rp 1.000/lbr"
export const formatExtra = (extra: number, per: OptionGroup["per"]): string =>
  extra === 0
    ? "Termasuk"
    : `+Rp ${extra.toLocaleString("id-ID")}${per === "lembar" ? "/lbr" : ""}`;
