import { createFileRoute, redirect } from "@tanstack/react-router";
// Legacy path from before the panel moved under /admin.
export const Route = createFileRoute("/configuracion")({
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/admin/configuracion", search: search as never, statusCode: 301 });
  },
});
