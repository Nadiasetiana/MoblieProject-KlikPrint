import { StyleSheet } from "react-native";

// EXTERNAL STYLE (modul 3.2): style ditulis di file terpisah, lalu di-import ke index.tsx
export const colors = {
  purple: "#210a43",
  pink: "#F48FB1",
  background: "#EEF0FF",
  card: "#FFFFFF",
  textDark: "#0F172A",
  textGray: "#64748B",
};

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: colors.textDark,
    marginTop: 30,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textGray,
    marginBottom: 16,
  },
  themeButton: {
    backgroundColor: colors.purple,
    padding: 12,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginBottom: 4,
  },
  themeButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 12,
    marginLeft: 8,
  },
  content: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: colors.textDark,
    marginTop: 20,
    marginBottom: 12,
  },
  card: {
    backgroundColor: colors.card,
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    elevation: 3,
    shadowColor: "#000",
  },
  cardBody: {  flex: 1,  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: colors.textDark,
  },
  cardSubtitle: {
    fontSize: 13,
    color: colors.textGray,
    marginTop: 2,
  },
  cardPrice: {
    fontSize: 13,
    fontWeight: "bold",
    color: colors.pink,
    marginTop: 4,
  },
  badge: {
    backgroundColor: colors.pink,
    color: "#068528",
    fontSize: 11,
    fontWeight: "bold",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: 8,
    alignSelf: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  status: {
    fontSize: 12,
    fontWeight: "bold",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 5,
    overflow: "hidden",
  },
  orderTotal: {
    fontSize: 14,
    fontWeight: "bold",
    color: colors.textDark,
    marginTop: 4,
  },
  button: {
    backgroundColor: colors.pink,
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 15,
  },
});