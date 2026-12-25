import { StyleSheet } from "react-native";

// EXTERNAL STYLE (modul 3.2) – tata letak halaman Home.
// Warna TIDAK ditulis di sini, tapi diambil dari src/constants/palette.ts
// supaya light mode & dark mode konsisten.
export const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingBottom: 32,
  },

  // ---------- HERO (header gelap) ----------
  hero: {
    paddingTop: 56,
    paddingHorizontal: 20,
    paddingBottom: 56,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden",
  },
  heroBubbleBig: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    top: -70,
    right: -60,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  heroBubbleSmall: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    bottom: -40,
    left: -30,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  avatarText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 16,
  },
  heroUser: {
    flex: 1,
    marginLeft: 12,
  },
  heroHello: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  heroEmail: {
    fontSize: 12,
    marginTop: 2,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    marginLeft: 8,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "800",
    lineHeight: 32,
    marginTop: 24,
  },
  heroSubtitle: {
    fontSize: 14,
    marginTop: 6,
    lineHeight: 20,
  },
  ctaButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 10,
    backgroundColor: "#FBF5EA",
    paddingVertical: 13,
    paddingLeft: 18,
    paddingRight: 14,
    borderRadius: 16,
    marginTop: 20,
  },
  ctaText: {
    fontSize: 15,
    fontWeight: "800",
  },
  ctaArrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },

  // ---------- STATISTIK (menumpuk di bawah hero) ----------
  statsCard: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginTop: -32,
    borderRadius: 20,
    paddingVertical: 16,
  },
  statItem: {
    flex: 1,
    alignItems: "center",
  },
  statDivider: {
    width: 1,
    marginVertical: 4,
  },
  statValue: {
    fontSize: 22,
    fontWeight: "800",
  },
  statLabel: {
    fontSize: 12,
    marginTop: 2,
  },

  // ---------- SECTION ----------
  section: {
    paddingHorizontal: 20,
    marginTop: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  sectionHint: {
    fontSize: 13,
    fontWeight: "600",
  },

  // ---------- AKSI CEPAT ----------
  quickRow: {
    flexDirection: "row",
    gap: 12,
  },
  quickTile: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 14,
    borderRadius: 18,
  },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  quickLabel: {
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },

  // ---------- PANEL PROMO ----------
  promoPanel: {
    borderRadius: 18,
    padding: 14,
    marginTop: 12,
  },
  promoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
  },
  promoCode: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  promoCopy: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  promoCopyText: {
    fontSize: 12,
    fontWeight: "700",
  },

  // ---------- BANNER LIBUR ----------
  banner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 18,
    marginTop: 16,
  },
  bannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  bannerBody: {
    flex: 1,
    marginHorizontal: 12,
  },
  bannerLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: "700",
    marginTop: 2,
  },
  bannerSub: {
    fontSize: 12,
    marginTop: 2,
  },

  // ---------- KARTU LAYANAN (geser horizontal) ----------
  serviceList: {
    paddingHorizontal: 20,
    gap: 12,
  },
  serviceCard: {
    width: 158,
    padding: 16,
    borderRadius: 20,
  },
  serviceIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  serviceName: {
    fontSize: 15,
    fontWeight: "800",
  },
  serviceDesc: {
    fontSize: 12,
    marginTop: 4,
    lineHeight: 16,
    minHeight: 32,
  },
  servicePrice: {
    fontSize: 14,
    fontWeight: "800",
    marginTop: 10,
  },
  serviceUnit: {
    fontSize: 12,
    fontWeight: "500",
  },
  badge: {
    position: "absolute",
    top: 12,
    right: 12,
    fontSize: 10,
    fontWeight: "800",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: "hidden",
  },

  // ---------- DAFTAR PESANAN ----------
  orderCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 18,
    marginBottom: 10,
  },
  orderIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  orderBody: {
    flex: 1,
    marginHorizontal: 12,
  },
  orderTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  orderMeta: {
    fontSize: 12,
    marginTop: 3,
  },
  orderRight: {
    alignItems: "flex-end",
  },
  orderPrice: {
    fontSize: 14,
    fontWeight: "800",
  },
  chip: {
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: "hidden",
    marginTop: 6,
  },
});
