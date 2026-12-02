import { createFileRoute, redirect } from "@tanstack/react-router";
// Compatibility alias: the official internal access is /admin.
export const Route = createFileRoute("/auth")({
  beforeLoad: () => {
    throw redirect({ to: "/admin", statusCode: 301 });
  },
});
