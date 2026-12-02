import { createFileRoute } from "@tanstack/react-router";
import { Analytics } from "@/components/admin/analytics";
import { pageHead } from "@/lib/admin/meta";
import { analyticsOptions } from "@/lib/admin/query";
import { defaultAnalyticsRange } from "@/lib/admin/logistics";
export const Route = createFileRoute("/admin/_authenticated/analytics")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(analyticsOptions(defaultAnalyticsRange())),
  head: () =>
    pageHead(
      "Analytics",
      "Accesos registrados de NOMAA por fechas, establecimiento, sucursal y placa, con evolución de actividad.",
    ),
  component: Analytics,
});
