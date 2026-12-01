import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Alert, FlatList, Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Button } from "@/components/button";
import { useRealtimeInvalidate } from "@/hooks/use-realtime";
import { useRole } from "@/hooks/use-role";
import { money } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { colors } from "@/theme";
import { Product } from "@/types";

const isLow = (p: Product) => p.active && p.stock <= p.min_stock;

export default function Products() {
  const qc = useQueryClient();
  const { isAdmin } = useRole();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");

  useRealtimeInvalidate("products", ["products"]);

  const { data = [], refetch, isRefetching } = useQuery({
    queryKey: ["products"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").order("name");
      if (error) throw error;
      return data as Product[];
    },
  });

  const lowCount = data.filter(isLow).length;
  const refresh = () => qc.invalidateQueries({ queryKey: ["products"] });
  const fail = (e: any) => Alert.alert("Error", e?.message ?? "Algo salió mal");

  const add = useMutation({
    mutationFn: async () => {
      const p = Number(price.replace(",", "."));
      const s = Number(stock || 0);
      if (!name.trim() || isNaN(p) || !Number.isInteger(s) || s < 0)
        throw new Error("Completá nombre, precio y stock válidos");
      const { error } = await supabase.from("products").insert({ name: name.trim(), price: p, stock: s });
      if (error) throw error;
    },
    onSuccess: () => {
      setName("");
      setPrice("");
      setStock("");
      refresh();
    },
    onError: fail,
  });

  const toggle = useMutation({
    mutationFn: async (p: Product) => {
      const { error } = await supabase.from("products").update({ active: !p.active }).eq("id", p.id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: fail,
  });

  const adjust = useMutation({
    mutationFn: async ({ p, delta }: { p: Product; delta: number }) => {
      const { error } = await supabase.rpc("adjust_stock", { p_product: p.id, p_delta: delta });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: fail,
  });

  return (
    <FlatList
      style={styles.container}
      data={data}
      keyExtractor={(p) => p.id}
      refreshing={isRefetching}
      onRefresh={refetch}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, gap: 8 }}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 8 }}>
          {lowCount > 0 && (
            <View style={styles.alert}>
              <Text style={styles.alertText}>
                ⚠ {lowCount} {lowCount === 1 ? "producto con stock bajo" : "productos con stock bajo"}
              </Text>
            </View>
          )}
          {isAdmin && (
            <>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput style={[styles.input, { flex: 1 }]} placeholder="Producto (ej: Pañales G x30)" value={name} onChangeText={setName} />
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput style={[styles.input, { flex: 1 }]} placeholder="Precio" keyboardType="decimal-pad" value={price} onChangeText={setPrice} />
                <TextInput style={[styles.input, { flex: 1 }]} placeholder="Stock inicial" keyboardType="number-pad" value={stock} onChangeText={setStock} />
              </View>
              <Button title="Agregar producto" onPress={() => add.mutate()} loading={add.isPending} />
            </>
          )}
        </View>
      }
      ListEmptyComponent={<Text style={styles.empty}>Todavía no hay productos.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.top}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, !item.active && { color: colors.muted }]}>{item.name}</Text>
              <Text style={styles.price}>
                {money(item.price)} ·{" "}
                <Text style={isLow(item) ? styles.low : undefined}>
                  Stock: {item.stock}{isLow(item) ? " (bajo)" : ""}
                </Text>
              </Text>
            </View>
            {isAdmin && (
              <Switch value={item.active} onValueChange={() => toggle.mutate(item)} trackColor={{ true: colors.primary }} />
            )}
          </View>
          {isAdmin && (
            <View style={styles.adjustRow}>
              {[-1, 1, 10].map((d) => (
                <Pressable key={d} style={styles.adjustBtn} onPress={() => adjust.mutate({ p: item, delta: d })}>
                  <Text style={styles.adjustText}>{d > 0 ? `+${d}` : d}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 14, fontSize: 16 },
  alert: { backgroundColor: "#FDECEA", borderRadius: 12, padding: 12 },
  alertText: { color: colors.danger, fontWeight: "700" },
  empty: { textAlign: "center", color: colors.muted, marginTop: 20 },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 12, gap: 10, borderWidth: 1, borderColor: colors.border },
  top: { flexDirection: "row", alignItems: "center" },
  name: { fontSize: 16, fontWeight: "600", color: colors.text },
  price: { color: colors.muted, marginTop: 2 },
  low: { color: colors.danger, fontWeight: "700" },
  adjustRow: { flexDirection: "row", gap: 8 },
  adjustBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: colors.primary },
  adjustText: { color: colors.primary, fontWeight: "700" },
});
