import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Button } from "@/components/button";
import { useRealtimeInvalidate } from "@/hooks/use-realtime";
import { money } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { colors } from "@/theme";
import { Product } from "@/types";

export function NewOrder() {
  const qc = useQueryClient();
  const [customer, setCustomer] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [qty, setQty] = useState<Record<string, number>>({});

  useRealtimeInvalidate("products", ["products"]);

  const { data: products = [] } = useQuery({
    queryKey: ["products", "active"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").eq("active", true).order("name");
      if (error) throw error;
      return data as Product[];
    },
  });

  const total = useMemo(
    () => products.reduce((sum, p) => sum + p.price * (qty[p.id] ?? 0), 0),
    [products, qty]
  );
  const count = Object.values(qty).reduce((a, b) => a + b, 0);

  const change = (p: Product, delta: number) =>
    setQty((q) => ({ ...q, [p.id]: Math.min(p.stock, Math.max(0, (q[p.id] ?? 0) + delta)) }));

  const save = useMutation({
    mutationFn: async () => {
      const items = Object.entries(qty)
        .filter(([, n]) => n > 0)
        .map(([product_id, quantity]) => ({ product_id, quantity }));
      const { error } = await supabase.rpc("create_order", {
        p_customer: customer.trim(),
        p_phone: phone.trim() || null,
        p_notes: notes.trim() || null,
        p_items: items,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      router.back();
    },
    onError: (e: any) => Alert.alert("No se pudo guardar", e?.message ?? "Probá de nuevo."),
  });

  return (
    <View style={styles.container}>
      <FlatList
        data={products}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 8 }}
        ListHeaderComponent={
          <View style={{ gap: 10, marginBottom: 12 }}>
            <TextInput style={styles.input} placeholder="Nombre del cliente *" value={customer} onChangeText={setCustomer} />
            <TextInput style={styles.input} placeholder="Teléfono" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
            <TextInput style={[styles.input, { height: 72, paddingTop: 12 }]} placeholder="Notas (dirección, horario...)" multiline value={notes} onChangeText={setNotes} />
            <Text style={styles.section}>Productos</Text>
          </View>
        }
        ListEmptyComponent={<Text style={styles.empty}>No hay productos activos cargados.</Text>}
        renderItem={({ item }) => {
          const n = qty[item.id] ?? 0;
          const out = item.stock <= 0;
          return (
            <View style={[styles.row, out && { opacity: 0.55 }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.price}>
                  {money(item.price)} · {out ? "Sin stock" : `Stock: ${item.stock}`}
                </Text>
              </View>
              {!out && (
                <View style={styles.stepper}>
                  <Pressable style={styles.stepBtn} onPress={() => change(item, -1)}><Text style={styles.stepText}>−</Text></Pressable>
                  <Text style={styles.qty}>{n}</Text>
                  <Pressable style={[styles.stepBtn, n >= item.stock && { opacity: 0.4 }]} onPress={() => change(item, 1)}><Text style={styles.stepText}>+</Text></Pressable>
                </View>
              )}
            </View>
          );
        }}
      />
      <View style={styles.footer}>
        <Text style={styles.totalText}>{count} ítems · {money(total)}</Text>
        <Button
          title="Guardar pedido"
          onPress={() => save.mutate()}
          loading={save.isPending}
          disabled={!customer.trim() || count === 0}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 14, fontSize: 16 },
  section: { fontSize: 18, fontWeight: "700", color: colors.text, marginTop: 4 },
  empty: { textAlign: "center", color: colors.muted, marginTop: 20 },
  row: { flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.border },
  name: { fontSize: 16, fontWeight: "600", color: colors.text },
  price: { color: colors.muted, marginTop: 2 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  stepText: { color: "#fff", fontSize: 20, fontWeight: "700", lineHeight: 22 },
  qty: { minWidth: 20, textAlign: "center", fontSize: 17, fontWeight: "700" },
  footer: { padding: 16, gap: 10, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border },
  totalText: { fontSize: 18, fontWeight: "700", color: colors.text, textAlign: "center" },
});
