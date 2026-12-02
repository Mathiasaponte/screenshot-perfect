import { createFileRoute } from "@tanstack/react-router";
import { Requests } from "@/components/admin/requests";
import { pageHead } from "@/lib/admin/meta";

export const Route = createFileRoute("/admin/_authenticated/solicitudes")({
  head: () =>
    pageHead("Solicitudes", "Registro privado de peticiones y cambios de destino de placas NOMAA."),
  component: Requests,
});
