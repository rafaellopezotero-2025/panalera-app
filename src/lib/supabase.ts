import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { createClient } from "@supabase/supabase-js";

const webMemory = new Map<string, string>();
const webStorage = {
  getItem: async (key: string) =>
    typeof window === "undefined" ? webMemory.get(key) ?? null : window.localStorage.getItem(key),
  setItem: async (key: string, value: string) => {
    if (typeof window === "undefined") webMemory.set(key, value);
    else window.localStorage.setItem(key, value);
  },
  removeItem: async (key: string) => {
    if (typeof window === "undefined") webMemory.delete(key);
    else window.localStorage.removeItem(key);
  },
};

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: {
      storage: Platform.OS === "web" ? webStorage : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
