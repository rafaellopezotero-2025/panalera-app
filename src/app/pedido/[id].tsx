import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { StatusBadge } from "@/components/status-badge";
import { useRole } from "@/hooks/use-role";
import { dateTime, money } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { printTicket, shareTicket } from "@/lib/ticket";
import { colors } from "@/theme";
import { Order, Status } from "@/types";

export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const { isAdmin } = useRole();

  const { data: order, isLoading } = useQuery({
    queryKey: ["order", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data as Order;
    },
  });

  const setStatus = useMutation({
    mutationFn: async (status: Status) => {
      const { error } = await supabase.from("orders").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["order", id] });
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (e: any) => Alert.alert("No se pudo actualizar", e?.message ?? "Probá de nuevo."),
  });

  const ticket = (fn: (o: Order) => Promise<void>) => async () => {
    try {
      await fn(order!);
    } catch {
      Alert.alert("Ticket", "No se pudo generar el ticket.");
    }
  };

  if (isLoading || !order) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />;

  const digits = (order.phone ?? "").replace(/\D/g, "");

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.name}>{order.customer_name}</Text>
          <StatusBadge status={order.status} />
        </View>
        <Text style={styles.meta}>{dateTime(order.created_at)}</Text>
        {order.phone ? <Text style={styles.meta}>Tel: {order.phone}</Text> : null}
        {order.notes ? <Text style={styles.notes}>{order.notes}</Text> : null}
      </View>

      {digits ? (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button title="Llamar" variant="outline" onPress={() => Linking.openURL(`tel:${digits}`)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="WhatsApp" variant="outline" onPress={() => Linking.openURL(`https://wa.me/${digits}`)} />
          </View>
        </View>
      ) : null}

      <View style={styles.card}>
        {order.order_items?.map((it) => (
          <View key={it.id} style={styles.rowBetween}>
            <Text style={styles.item}>{it.quantity} × {it.name}</Text>
            <Text style={styles.item}>{money(it.price * it.quantity)}</Text>
          </View>
        ))}
        <View style={[styles.rowBetween, styles.totalRow]}>
          <Text style={styles.total}>Total</Text>
          <Text style={styles.total}>{money(order.total)}</Text>
        </View>
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button title="Imprimir ticket" variant="outline" onPress={ticket(printTicket)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Compartir ticket" variant="outline" onPress={ticket(shareTicket)} />
        </View>
      </View>

      {order.status === "pendiente" ? (
        <View style={{ gap: 10 }}>
          <Button title="Marcar como entregado" onPress={() => setStatus.mutate("entregado")} loading={setStatus.isPending} />
          {isAdmin ? (
            <Button
              title="Cancelar pedido"
              variant="danger"
              onPress={() =>
                Alert.alert("Cancelar pedido", "Se devuelve el stock. ¿Seguro?", [
                  { text: "No" },
                  { text: "Sí, cancelar", style: "destructive", onPress: () => setStatus.mutate("cancelado") },
                ])
              }
            />
          ) : (
            <Text style={styles.note}>Solo un administrador puede cancelar pedidos.</Text>
          )}
        </View>
      ) : order.status === "entregado" || isAdmin ? (
        <Button title="Volver a pendiente" variant="outline" onPress={() => setStatus.mutate("pendiente")} loading={setStatus.isPending} />
      ) : (
        <Text style={styles.note}>Solo un administrador puede reabrir pedidos cancelados.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 6, borderWidth: 1, borderColor: colors.border },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 20, fontWeight: "700", color: colors.text, flex: 1 },
  meta: { color: colors.muted },
  notes: { color: colors.text, marginTop: 4 },
  item: { fontSize: 16, color: colors.text },
  totalRow: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border },
  total: { fontSize: 18, fontWeight: "800", color: colors.text },
  note: { textAlign: "center", color: colors.muted },
});
