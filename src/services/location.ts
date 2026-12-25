// =====================================================================
// MODUL 5: perhitungan jarak & ongkir dari koordinat GPS
// (pengambilan lokasinya ada di src/app/delivery.tsx dengan expo-location)
// =====================================================================

// Lokasi toko KlikPrint (bawaan; admin bisa mengubahnya di menu Atur Toko)
// Jl. Karyawiguna No.152 A, Babatan, Tegalgondo, Kec. Karang Ploso, Kab. Malang
export const STORE_LOCATION = {
  name: "Toko KlikPrint",
  latitude: -7.921563, // Plus Code 6P4J3JH2+92
  longitude: 112.600062,
};

export interface DistanceShipping {
  distanceKm: number;
  deliverable: boolean;
  cost: number;
  estimate: string;
}

// FITUR PENGANTARAN: tarif ongkir (diatur admin, lihat shop_settings)
export interface DeliveryRates {
  storeLat: number;
  storeLng: number;
  maxKm: number; // jangkauan maksimal (area Malang)
  baseFee: number; // tarif dasar
  stepM: number; // kelipatan jarak (meter)
  stepFee: number; // tambahan tiap kelipatan
}

export const DEFAULT_DELIVERY_RATES: DeliveryRates = {
  storeLat: STORE_LOCATION.latitude,
  storeLng: STORE_LOCATION.longitude,
  maxKm: 15,
  baseFee: 2000,
  stepM: 100,
  stepFee: 200,
};

// Rumus Haversine: jarak garis lurus antara 2 titik di permukaan bumi (km)
export function getDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371; // jari-jari bumi dalam km
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Ongkir = tarif dasar + tarif per kelipatan jarak (dibulatkan ke atas)
// Rumus yang sama dipakai server (set_order_delivery di supabase-delivery.sql)
export function deliveryFeeForKm(
  km: number,
  rates: DeliveryRates = DEFAULT_DELIVERY_RATES,
): number {
  const steps = Math.ceil((km * 1000) / rates.stepM);
  return rates.baseFee + steps * rates.stepFee;
}

// Ongkir kurir toko berdasarkan jarak dari toko
export function getShippingByDistance(
  latitude: number,
  longitude: number,
  rates: DeliveryRates = DEFAULT_DELIVERY_RATES,
): DistanceShipping {
  const distanceKm = getDistanceKm(
    rates.storeLat,
    rates.storeLng,
    latitude,
    longitude,
  );
  if (distanceKm > rates.maxKm)
    return { distanceKm, deliverable: false, cost: 0, estimate: "-" };
  // Perkiraan waktu: 15 menit persiapan + ±3 menit per km (motor dalam kota)
  const minutes = Math.round((15 + distanceKm * 3) / 5) * 5;
  return {
    distanceKm,
    deliverable: true,
    cost: deliveryFeeForKm(distanceKm, rates),
    estimate: `±${minutes} menit`,
  };
}

// 4.236 -> "4,2 km", 0.35 -> "350 m"
export const formatDistance = (km: number): string =>
  km < 1
    ? `${Math.round(km * 1000)} m`
    : `${km.toLocaleString("id-ID", { maximumFractionDigits: 1 })} km`;
