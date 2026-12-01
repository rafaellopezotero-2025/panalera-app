import { StyleSheet, Text, View } from "react-native";
import { colors } from "@/theme";
import { Status } from "@/types";

const LABEL: Record<Status, string> = {
  pendiente: "Pendiente",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <View style={[styles.badge, { backgroundColor: colors[status] + "22" }]}>
      <Text style={[styles.text, { color: colors[status] }]}>{LABEL[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  text: { fontSize: 12, fontWeight: "700" },
});
