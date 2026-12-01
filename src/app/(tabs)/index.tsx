import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { StatusBadge } from "@/components/status-badge";
import { dateTime, money } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { colors } from "@/theme";
import { Order, Status } from "@/types";

const FILTERS: { key: Status; label: string }[] = [
  { key: "pendiente", label: "Pendientes" },
  { key: "entregado", label: "Entregados" },
  { key: "cancelado", label: "Cancelados" },
];

export default function Orders() {
  const [filter, setFilter] = useState<Status>("pendiente");
  const qc = useQueryClient();

  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ["orders", filter],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .eq("status", filter)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Order[];
    },
  });

  // Cuando otro celular crea o cambia un pedido, se actualiza la lista
  useEffect(() => {
    const channel = supabase
      .channel("orders-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () =>
        qc.invalidateQueries({ queryKey: ["orders"] })
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc]);

  return (
    <View style={styles.container}>
      <View style={styles.filters}>
        {FILTERS.map((f) => (
          <Pressable
            key={f.key}
            onPress={() => setFilter(f.key)}
            style={[styles.chip, filter === f.key && styles.chipActive]}
          >
            <Text style={[styles.chipText, filter === f.key && { color: "#fff" }]}>{f.label}</Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      ) : error ? (
        <Text style={styles.empty}>No se pudieron cargar los pedidos.</Text>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(o) => o.id}
          refreshing={isRefetching}
          onRefresh={refetch}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          ListEmptyComponent={<Text style={styles.empty}>No hay pedidos acá.</Text>}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => router.push(`/pedido/${item.id}`)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.customer_name}</Text>
                <Text style={styles.meta}>{dateTime(item.created_at)}</Text>
              </View>
              <View style={{ alignItems: "flex-end", gap: 6 }}>
                <Text style={styles.total}>{money(item.total)}</Text>
                <StatusBadge status={item.status} />
              </View>
            </Pressable>
          )}
        />
      )}

      <View style={styles.footer}>
        <Button title="+ Nuevo pedido" onPress={() => router.push("/pedido/nuevo")} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  filters: { flexDirection: "row", gap: 8, padding: 16, paddingBottom: 0 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontWeight: "600" },
  card: { flexDirection: "row", backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 12, borderWidth: 1, borderColor: colors.border },
  name: { fontSize: 17, fontWeight: "700", color: colors.text },
  meta: { color: colors.muted, marginTop: 2 },
  total: { fontSize: 17, fontWeight: "700", color: colors.text },
  empty: { textAlign: "center", color: colors.muted, marginTop: 40 },
  footer: { padding: 16, backgroundColor: colors.bg },
});
