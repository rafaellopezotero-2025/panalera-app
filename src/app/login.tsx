import { useState } from "react";
import { Alert, StyleSheet, Text, TextInput, View } from "react-native";
import { Button } from "@/components/button";
import { supabase } from "@/lib/supabase";
import { colors } from "@/theme";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function signIn() {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (error) Alert.alert("No se pudo ingresar", "Revisá el email y la contraseña.");
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Pañalera</Text>
      <Text style={styles.subtitle}>Ingresá para tomar pedidos</Text>
      <TextInput
        style={styles.input}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Contraseña"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      <Button title="Ingresar" onPress={signIn} loading={loading} disabled={!email || !password} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 24, gap: 12, backgroundColor: colors.bg },
  title: { fontSize: 32, fontWeight: "800", color: colors.primary },
  subtitle: { fontSize: 16, color: colors.muted, marginBottom: 12 },
  input: {
    height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.card, paddingHorizontal: 14, fontSize: 16,
  },
});
