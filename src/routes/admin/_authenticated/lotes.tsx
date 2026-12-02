import { createFileRoute } from "@tanstack/react-router";
import { Lots } from "@/components/admin/lots";
import { pageHead } from "@/lib/admin/meta";
export const Route = createFileRoute("/admin/_authenticated/lotes")({
  head: () =>
    pageHead(
      "Lotes de fabricación",
      "Reserva, exportación CSV y recepción de códigos físicos consecutivos para placas NOMAA.",
    ),
  component: Lots,
});
