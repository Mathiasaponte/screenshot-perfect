import { createFileRoute, redirect } from "@tanstack/react-router";
// Legacy path from before the panel moved under /admin.
export const Route = createFileRoute("/dispositivos")({
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/admin/dispositivos", search: search as never, statusCode: 301 });
  },
});
