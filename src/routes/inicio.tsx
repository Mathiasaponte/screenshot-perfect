import { createFileRoute, redirect } from "@tanstack/react-router";
// Legacy path from before the panel moved under /admin.
export const Route = createFileRoute("/inicio")({
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/admin/inicio", search: search as never, statusCode: 301 });
  },
});
