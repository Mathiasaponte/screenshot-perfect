import { createFileRoute, redirect } from "@tanstack/react-router";
// Legacy path from before the panel moved under /admin.
export const Route = createFileRoute("/sucursales")({
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/admin/sucursales", search: search as never, statusCode: 301 });
  },
});
