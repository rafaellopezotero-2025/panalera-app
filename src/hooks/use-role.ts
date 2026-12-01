import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/lib/supabase";
import { Profile } from "@/types";

export function useRole() {
  const { session } = useSession();
  const { data, isLoading } = useQuery({
    queryKey: ["profile", session?.user.id],
    enabled: !!session,
    staleTime: 1000 * 60 * 5,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("email, role")
        .eq("id", session!.user.id)
        .single();
      if (error) throw error;
      return data as Profile;
    },
  });
  return {
    loading: isLoading,
    email: data?.email ?? session?.user.email ?? null,
    role: data?.role ?? "empleado",
    isAdmin: data?.role === "admin",
  };
}
