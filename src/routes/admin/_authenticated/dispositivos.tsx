import { createFileRoute } from "@tanstack/react-router";
import { Records } from "@/components/admin/records";
import { pageHead } from "@/lib/admin/meta";
export const Route = createFileRoute("/admin/_authenticated/dispositivos")({
  validateSearch: (search: Record<string, unknown>): { nuevo?: boolean } =>
    search["nuevo"] === true || search["nuevo"] === "true" ? { nuevo: true } : {},
  head: () =>
    pageHead(
      "Placas",
      "Inventario de placas físicas NFC y QR, códigos permanentes, negocios y destinos en NOMAA.",
    ),
  component: DevicesRoute,
});

function DevicesRoute() {
  const search = Route.useSearch();
  return <Records table="devices" createInitially={Boolean(search.nuevo)} />;
}
