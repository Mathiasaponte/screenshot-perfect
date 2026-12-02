import { createFileRoute } from "@tanstack/react-router";
import { Inventory } from "@/components/admin/inventory";
import { pageHead } from "@/lib/admin/meta";
import { inventoryHistoryOptions } from "@/lib/admin/query";
export const Route = createFileRoute("/admin/_authenticated/inventario")({
  loader: ({ context }) => context.queryClient.ensureQueryData(inventoryHistoryOptions()),
  head: () =>
    pageHead(
      "Inventario",
      "Existencias y estados de placas NOMAA con historial de movimientos y autorizaciones internas.",
    ),
  component: Inventory,
});
