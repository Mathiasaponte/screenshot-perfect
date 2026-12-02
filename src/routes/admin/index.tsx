import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/admin/meta";
import { Auth } from "@/components/admin/auth";

// Official internal access: signed-in users go to the panel, whose loader denies accounts without an internal role.
export const Route = createFileRoute("/admin/")({
  ssr: false,
  head: () => pageHead("Acceso interno", "Acceso del equipo interno de NOMAA."),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/admin/inicio" });
  },
  component: Auth,
});
