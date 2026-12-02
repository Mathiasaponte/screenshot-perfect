import { createFileRoute } from "@tanstack/react-router";
import { Lots } from "@/components/admin/lots";
import { pageHead } from "@/lib/admin/meta";
export const Route = createFileRoute("/admin/_authenticated/lotes")({
  head: () =>
    pageHead(
      "Lotes de fabricación",
      "Lotes NOMAA con proveedor, costos en MXN, fabricación, documentación y recepción de placas con códigos permanentes.",
    ),
  component: Lots,
});
