import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { useRole } from "@/hooks/use-role";
import { supabase } from "@/lib/supabase";
import { colors } from "@/theme";

export default function Account() {
  const { email, isAdmin } = useRole();

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.label}>Sesión iniciada como</Text>
        <Text style={styles.email}>{email}</Text>
        <View style={[styles.badge, { backgroundColor: (isAdmin ? colors.primary : colors.muted) + "22" }]}>
          <Text style={[styles.badgeText, { color: isAdmin ? colors.primary : colors.muted }]}>
            {isAdmin ? "Administrador" : "Empleado"}
          </Text>
        </View>
        <Text style={styles.help}>
          {isAdmin
            ? "Podés cargar productos, ajustar stock y cancelar pedidos."
            : "Podés tomar pedidos y marcarlos como entregados. Cargar productos, ajustar stock y cancelar pedidos lo hace un administrador."}
        </Text>
      </View>
      <Button title="Cerrar sesión" variant="outline" onPress={() => supabase.auth.signOut()} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: 16, gap: 16 },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 16, gap: 8, borderWidth: 1, borderColor: colors.border },
  label: { color: colors.muted },
  email: { fontSize: 18, fontWeight: "700", color: colors.text },
  badge: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 12, fontWeight: "700" },
  help: { color: colors.text, marginTop: 4 },
});
