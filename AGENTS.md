<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture
- Keep operational mutations in authenticated TanStack server functions using the caller-scoped client; RLS and database triggers enforce private access and permanent device identifiers.
- Store roles separately from profiles; every administrative handler checks internal membership, and only Owner provisions Operator via a caller-scoped RPC after privileged account creation. Why: direct RPC calls and UI actions must share authorization and atomic role auditing.
- Keep role permissions in the browser-safe permissions module; enforce them independently in server handlers and RLS, with Operator limited to their own profile and no staff management. Why: hidden controls alone do not protect data.
- Use database triggers for immutable destination history, inventory movements and audit records so every write path preserves the same rules.
- Track assignment intervals in device_assignments through inventory-triggered device updates; preserve closed rows and deactivate prior destinations on return/reassignment. Why: reuse must retain provenance without routing a new customer to the old destination.
- Apply destinations through change_plate_destination with request metadata; database triggers atomically snapshot location, operator and request history, including direct-write compatibility. Why: no successful change may lose its origin or historical context.
- Read complete plate assignment/destination history with per-device paginated server queries, not the global recent-history sample. Why: older assignments must remain accessible regardless of platform activity.
- Keep each navigation module in its own protected route and share the administrative shell and record editor.
- Resolve physical plate links in the public server route /$code and preserve legacy /n/$code links: privileged read limited to status and destination, event logged server-side; link host comes only from VITE_PUBLIC_LINK_BASE. Physical codes are immutable strings from 000001 through 9999999 and are never reused.
- Record inventory movements only through the record_inventory_movement database function, which enforces role and valid state transitions.
- Reserve physical codes and import plates through database functions that validate the whole operation before writing; lot exports always use the permanent go.nomaa.app URL and imports never overwrite existing plates.
- / is the public commercial landing (no private data, contact CTA only from salesContactUrl). The private panel lives under /admin (sign-in at /admin, protected pages in routes/admin/_authenticated); old root panel paths, /overview and /auth are 301 redirects. Why: owner separated public brand from internal tool.
- INICIO (/admin/inicio) is the panel home: a full-screen MapLibre map on the keyless OpenFreeMap dark style. Why: real geography without API keys.
- Map pins come only from devices whose branch has stored coordinates; ambient canvas effects never encode business data. Why: never invent locations or activity.
- INICIO groups devices into one map point per branch (GeoJSON source with clustering), never offsetting stored coordinates. Why: overlapping pins and fake positions.
- Per-device redirect activity comes from the device_activity() SQL aggregate, not row scans. Why: correct at any event volume.
- Permanently retired plates re-enter only through record_inventory_movement with explicit Owner authorization and a reason. Why: normal daily operations must not reverse a permanent retirement.
- Device status changes only inside record_inventory_movement (app.explicit_movement flag); triggers reject other status updates and non-'disponible' inserts. Why: inventory history must cover every state change.
- Brand: NOMAA is the product name everywhere; Aponte's Tech appears only as 'Powered by Aponte's Tech' / operator. Links never use the browser origin: VITE_PUBLIC_LINK_BASE (.env.production) or the productionLinkBase constant, and QR export is blocked unless it equals https://go.nomaa.app. Why: brand architecture chosen by owner.
- Public plate links rate-limit per hashed visitor address through the service-role-only redirect_rate_hit RPC and fail open on counter errors. Why: stop mass requests without ever blocking a real customer.
