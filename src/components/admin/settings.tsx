import { linkBase, productionLinkBase } from "@/lib/admin/rules";
import { useState, type FormEvent } from "react";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Save, Plus, ShieldCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { workspaceOptions } from "@/lib/admin/query";
import { saveProfile, createStaff } from "@/lib/admin/admin.functions";
import { canAdmin } from "@/lib/admin/permissions";
import { PageHeading, Section } from "./common";
export function Settings() {
  const { data } = useSuspenseQuery(workspaceOptions());
  const profile = data.profiles.find((p) => p.id === data.userId);
  const owner = canAdmin(data.roles.find((r) => r.user_id === data.userId)?.role, "manageStaff");
  const [name, setName] = useState(profile?.full_name || "");
  const preferences = profile?.preferences;
  const [digest, setDigest] = useState(
    Boolean(
      preferences &&
      typeof preferences === "object" &&
      !Array.isArray(preferences) &&
      preferences["digest"],
    ),
  );
  const [busy, setBusy] = useState(false);
  const [staff, setStaff] = useState(false);
  const [error, setError] = useState("");
  const query = useQueryClient();
  const save = useServerFn(saveProfile);
  const create = useServerFn(createStaff);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await save({ data: { full_name: name, preferences: { digest } } });
      await query.invalidateQueries({ queryKey: ["workspace"] });
      toast.success("Perfil actualizado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo actualizar");
    } finally {
      setBusy(false);
    }
  }
  async function addStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await create({
        data: {
          email: String(form.get("email")),
          full_name: String(form.get("full_name")),
          password: String(form.get("password")),
          role: "operator",
        },
      });
      await query.invalidateQueries({ queryKey: ["workspace"] });
      toast.success("Usuario interno creado");
      setStaff(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo crear el usuario");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        title="Configuración"
        description="Perfil, preferencias y acceso de tu equipo."
      />
      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        <Section title="Perfil del administrador">
          <form onSubmit={submit} className="p-6 space-y-5">
            <label className="field-label">
              Nombre completo
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="field-label">
              Correo electrónico
              <Input value={profile?.email ?? ""} disabled />
            </label>
            <div className="flex items-center gap-2 text-xs">
              <ShieldCheck size={15} className="text-primary" />
              <span className="capitalize">{owner ? "Owner" : "Operator"}</span>
            </div>
            <div className="flex items-center justify-between gap-4 pt-3 border-t border-border">
              <label htmlFor="digest" className="text-xs">
                Resumen de actividad preferido
              </label>
              <Switch id="digest" checked={digest} onCheckedChange={setDigest} />
            </div>
            <p className="text-[10px] text-muted-foreground">
              Preferencia guardada; envío de correos no activado.
            </p>
            <Button type="submit" disabled={busy}>
              <Save />
              Guardar perfil
            </Button>
          </form>
        </Section>
        <Section title="Información de la plataforma">
          <dl className="p-6 space-y-6">
            {[
              ["Plataforma", "NOMAA"],
              ["Operador", "Aponte's Tech"],
              ["Versión", "1.0 · Administración privada"],
              ["Conexión", "Lovable Cloud"],
              ["URL permanente", `${linkBase()}/{physical_code}`],
              ["Compatibilidad", `${linkBase()}/n/{public_code}`],
              [
                "Dominio definitivo",
                `${productionLinkBase} · conectado; salto de dominio pendiente`,
              ],
              ["Motor de redirecciones", "Activo"],
              ["Registro público", "Deshabilitado"],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 text-xs">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-right break-all">{value}</dd>
              </div>
            ))}
          </dl>
        </Section>
      </div>
      {owner && (
        <Section
          title="Usuarios internos"
          action={
            owner ? (
              <Button size="sm" onClick={() => setStaff(true)}>
                <Plus />
                Nuevo usuario
              </Button>
            ) : (
              <span className="text-[10px] text-muted-foreground">Gestionado por el owner</span>
            )
          }
        >
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Permisos</th>
                </tr>
              </thead>
              <tbody>
                {data.profiles
                  .filter((p) => data.roles.some((r) => r.user_id === p.id))
                  .map((p) => (
                    <tr key={p.id}>
                      <td>{p.full_name || "Sin nombre"}</td>
                      <td className="text-muted-foreground">{p.email}</td>
                      <td className="capitalize">
                        {data.roles
                          .filter((r) => r.user_id === p.id)
                          .map((r) => r.role)
                          .join(", ")}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}
      {staff && owner && (
        <Dialog
          open
          onOpenChange={(o) => {
            if (!o && !busy) setStaff(false);
          }}
        >
          <DialogContent>
            <DialogTitle>Nuevo usuario interno</DialogTitle>
            <DialogDescription>
              La cuenta se creará confirmada. Entrega la contraseña inicial de forma segura.
            </DialogDescription>
            <form onSubmit={addStaff} className="space-y-4">
              <label className="field-label">
                Nombre completo
                <Input name="full_name" required />
              </label>
              <label className="field-label">
                Correo electrónico
                <Input name="email" type="email" required />
              </label>
              <label className="field-label">
                Contraseña inicial
                <Input
                  name="password"
                  type="password"
                  required
                  minLength={12}
                  autoComplete="new-password"
                />
              </label>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck size={15} />
                Operator
              </div>
              {error && (
                <p role="alert" className="text-destructive text-xs">
                  {error}
                </p>
              )}
              <div className="flex justify-end">
                <Button disabled={busy}>
                  {busy ? <Loader2 className="animate-spin" /> : <Plus />}Crear usuario
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
