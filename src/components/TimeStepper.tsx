// =====================================================================
// MODUL 6: PEMILIH JAM SEDERHANA (tanpa library tambahan)
// [-] 09 [+]  :  [-] 00 [+]   -> dipakai di Pengaturan & Detail Pesanan
// =====================================================================
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { getPalette } from "../constants/palette";

type Palette = ReturnType<typeof getPalette>;

type Props = {
  hour: number;
  minute: number;
  onChange: (hour: number, minute: number) => void;
  c: Palette;
  minuteStep?: number; // default 5 menit sekali tekan
  disabled?: boolean;
};

const wrap = (value: number, max: number) => ((value % max) + max) % max;

export default function TimeStepper({
  hour,
  minute,
  onChange,
  c,
  minuteStep = 5,
  disabled,
}: Props) {
  const Step = ({
    icon,
    onPress,
  }: {
    icon: "remove" | "add";
    onPress: () => void;
  }) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={[
        styles.step,
        { backgroundColor: c.primarySoft, opacity: disabled ? 0.4 : 1 },
      ]}
    >
      <Ionicons name={icon} size={16} color={c.primary} />
    </Pressable>
  );

  return (
    <View style={styles.row}>
      <View style={styles.unit}>
        <Step
          icon="remove"
          onPress={() => onChange(wrap(hour - 1, 24), minute)}
        />
        <Text style={[styles.value, { color: c.text }]}>
          {String(hour).padStart(2, "0")}
        </Text>
        <Step icon="add" onPress={() => onChange(wrap(hour + 1, 24), minute)} />
      </View>
      <Text style={[styles.colon, { color: c.text }]}>:</Text>
      <View style={styles.unit}>
        <Step
          icon="remove"
          onPress={() => onChange(hour, wrap(minute - minuteStep, 60))}
        />
        <Text style={[styles.value, { color: c.text }]}>
          {String(minute).padStart(2, "0")}
        </Text>
        <Step
          icon="add"
          onPress={() => onChange(hour, wrap(minute + minuteStep, 60))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 10,
  },
  unit: { flexDirection: "row", alignItems: "center", gap: 8 },
  step: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  value: { fontSize: 24, fontWeight: "800", minWidth: 36, textAlign: "center" },
  colon: { fontSize: 22, fontWeight: "800" },
});
