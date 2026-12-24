// =====================================================================
// FITUR: LAPORAN ADMIN (dihitung dari daftar pesanan, tanpa tabel baru)
// Admin sudah bisa melihat semua pesanan (RLS), jadi ringkasan cukup
// dihitung di aplikasi dengan filter / reduce / sort (fungsi JS murni).
// =====================================================================
import type { Order } from "./service";

export type PeriodKey = "today" | "7d" | "30d" | "month";

export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "today", label: "Hari ini" },
  { key: "7d", label: "7 hari" },
  { key: "30d", label: "30 hari" },
  { key: "month", label: "Bulan ini" },
];

// Awal periode (jam 00.00 waktu HP)
export const periodStart = (key: PeriodKey, now = new Date()): Date => {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  if (key === "7d") d.setDate(d.getDate() - 6);
  if (key === "30d") d.setDate(d.getDate() - 29);
  if (key === "month") d.setDate(1);
  return d;
};

// Pesanan dihitung sebagai pendapatan kalau sudah lunas atau sudah diambil (selesai)
export const isPaid = (o: Order) =>
  o.paymentStatus === "lunas" || o.status === "selesai";

export interface DayBar {
  label: string; // "24/12"
  revenue: number;
  orders: number;
}

export interface RankItem {
  name: string;
  count: number;
  revenue: number;
}

export interface Report {
  totalOrders: number; // semua pesanan di periode (termasuk batal)
  activeOrders: number; // menunggu / dicetak / siap
  doneOrders: number;
  cancelledOrders: number;
  revenue: number; // pendapatan (lunas / selesai)
  unpaid: number; // tagihan yang belum dibayar (pesanan tidak batal)
  averageOrder: number; // rata-rata nilai pesanan yang dibayar
  totalSheets: number;
  days: DayBar[]; // pendapatan per hari
  services: RankItem[]; // layanan terlaris
  options: RankItem[]; // opsi cetak terpopuler
  busiestHours: { hour: number; count: number }[];
}

export function buildReport(
  orders: Order[],
  key: PeriodKey,
  now = new Date(),
): Report {
  const start = periodStart(key, now);
  const inPeriod = orders.filter(
    (o) => o.createdAt && new Date(o.createdAt) >= start,
  );
  const valid = inPeriod.filter((o) => o.status !== "dibatalkan");
  const paid = valid.filter(isPaid);

  const revenue = paid.reduce((sum, o) => sum + o.total, 0);
  const unpaid = valid
    .filter((o) => !isPaid(o))
    .reduce((sum, o) => sum + o.total, 0);

  // Pendapatan per hari, dari awal periode sampai hari ini
  const days: DayBar[] = [];
  for (const d = new Date(start); d <= now; d.setDate(d.getDate() + 1)) {
    const dayKey = d.toDateString();
    const ofDay = paid.filter(
      (o) => new Date(o.createdAt!).toDateString() === dayKey,
    );
    days.push({
      label: `${d.getDate()}/${d.getMonth() + 1}`,
      revenue: ofDay.reduce((sum, o) => sum + o.total, 0),
      orders: valid.filter(
        (o) => new Date(o.createdAt!).toDateString() === dayKey,
      ).length,
    });
  }

  // Layanan terlaris (berdasarkan jumlah pesanan)
  const serviceMap = new Map<string, RankItem>();
  for (const o of valid) {
    const name = o.serviceName ?? "Lainnya";
    const item = serviceMap.get(name) ?? { name, count: 0, revenue: 0 };
    item.count += 1;
    if (isPaid(o)) item.revenue += o.total;
    serviceMap.set(name, item);
  }

  // Opsi cetak terpopuler ("Berwarna", "Jilid spiral", dll.)
  const optionMap = new Map<string, RankItem>();
  for (const o of valid) {
    for (const part of (o.printOptions ?? "").split(" · ").filter(Boolean)) {
      const item = optionMap.get(part) ?? { name: part, count: 0, revenue: 0 };
      item.count += 1;
      optionMap.set(part, item);
    }
  }

  // Jam tersibuk (jam pesanan dibuat)
  const hourCount = new Map<number, number>();
  for (const o of valid) {
    const h = new Date(o.createdAt!).getHours();
    hourCount.set(h, (hourCount.get(h) ?? 0) + 1);
  }

  return {
    totalOrders: inPeriod.length,
    activeOrders: inPeriod.filter((o) =>
      ["menunggu", "dicetak", "siap"].includes(o.status),
    ).length,
    doneOrders: inPeriod.filter((o) => o.status === "selesai").length,
    cancelledOrders: inPeriod.filter((o) => o.status === "dibatalkan").length,
    revenue,
    unpaid,
    averageOrder: paid.length ? Math.round(revenue / paid.length) : 0,
    totalSheets: valid.reduce((sum, o) => sum + (o.sheets ?? 0), 0),
    days,
    services: [...serviceMap.values()].sort((a, b) => b.count - a.count),
    options: [...optionMap.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
    busiestHours: [...hourCount.entries()]
      .map(([hour, count]) => ({ hour, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3),
  };
}
