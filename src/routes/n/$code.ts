import { createFileRoute } from "@tanstack/react-router";
import { handlePublicRedirect } from "@/lib/admin/redirect-engine";

// Compatibility endpoint for plates manufactured with the former random identifier.
export const Route = createFileRoute("/n/$code")({
  server: {
    handlers: {
      GET: async ({ params, request }) => handlePublicRedirect(params.code, "legacy", request),
    },
  },
});
