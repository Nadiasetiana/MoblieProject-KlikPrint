// =====================================================================
// MODUL 5: perhitungan jarak & ongkir dari koordinat GPS
// (pengambilan lokasinya ada di src/app/delivery.tsx dengan expo-location)
// =====================================================================

// Lokasi toko KlikPrint (sekitar kampus UMM, Malang)
export const STORE_LOCATION = {
  name: "Toko KlikPrint",
  latitude: -7.9213,
  longitude: 112.5996,
};

export interface DistanceShipping {
  distanceKm: number;
  deliverable: boolean;
  cost: number;
  estimate: string;
}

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

// Ongkir kurir toko berdasarkan jarak dari toko
export function getShippingByDistance(
  latitude: number,
  longitude: number,
): DistanceShipping {
  const distanceKm = getDistanceKm(
    STORE_LOCATION.latitude,
    STORE_LOCATION.longitude,
    latitude,
    longitude,
  );

  if (distanceKm <= 3)
    return { distanceKm, deliverable: true, cost: 0, estimate: "30 menit" };
  if (distanceKm <= 10)
    return { distanceKm, deliverable: true, cost: 8000, estimate: "1 jam" };
  if (distanceKm <= 25)
    return { distanceKm, deliverable: true, cost: 15000, estimate: "2 jam" };
  return { distanceKm, deliverable: false, cost: 0, estimate: "-" };
}
