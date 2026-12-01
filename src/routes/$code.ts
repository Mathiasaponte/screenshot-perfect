import { createFileRoute } from "@tanstack/react-router";
import { handlePublicRedirect } from "@/lib/admin/redirect-engine";

// Static routes such as /auth and /inicio take precedence; only canonical numeric codes resolve here.
export const Route = createFileRoute("/$code")({
  server: {
    handlers: {
      GET: async ({ params, request }) => handlePublicRedirect(params.code, "physical", request),
    },
  },
});
