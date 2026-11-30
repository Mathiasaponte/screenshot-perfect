# Aponte's Tech — Phase one

## Implemented
- Lovable Cloud connection, ten private tables, migrations, roles separate from profiles and RLS.
- Email/password, Google and Lovable sign-in; no public registration. Verified first owner email authorized through a lifecycle trigger.
- Eight modules with real SQL counts, record search and pagination, empty states, confirmations and errors.
- Businesses, branches and devices create/read/edit; device assignment and deactivation preserve data.
- Permanent random public identifiers generated in PostgreSQL; QR PNG download uses exactly the NFC URL.
- Destination updates, automatic change history, device movements and audit triggers.
- Profiles/preferences and owner-only creation of internal accounts.

## Initial owner
Create the account for the user-confirmed owner email in Lovable Cloud → Users → Add user → Create new user. Its verified email is assigned owner automatically. Do not share credentials in chat. Google/Lovable sign-in only works for an already authorized account because signup is disabled.

## Explicit boundary
The go.apontetech.com DNS, hosting and redirect engine are NOT activated. Generated QR files encode the specified future permanent URL and must not be installed for production until that resolver is deployed. In this TanStack project the future resolver is a server route, not a new Supabase Edge Function. It must validate the public code, verify device status, read the destination securely and record one redirect event before returning an HTTP redirect. Never infer a published review from a redirect or distinguish QR/NFC using the shared link alone.

## Verification checklist
1. Create the owner account, sign in and verify private modules.
2. Create a real establishment, branch and device; assign the device to that branch.
3. Set a destination, then change it. Confirm both entries in the history and unchanged permanent URL.
4. Download the QR and verify its encoded content matches the permanent NFC link.
5. Put the device into maintenance, then deactivate. Verify inventory movements and retained destination history.
6. Create an operator; verify operations are allowed and user creation is forbidden. Verify a signed-out account and an account without roles cannot read private data.
7. Compare overview counts to the saved records. Analytics remains zero until a real redirect engine records events.
8. Test password recovery with a real account and email link on the final deployed domain.
9. Activate DNS and the real redirect engine separately before printing production QR or programming NFC.

## Limits
No client accounts, no redirect deployment, no fabricated event rows. Activity and inventory panes show their latest 30/100 entries; destination history pane shows the latest 100 platform changes. Summary SQL aggregates the entire database. Staff management currently creates and lists internal accounts; changing or revoking roles is not exposed in phase one. Email digest is a saved preference only; delivery is not enabled.

## Checks completed during implementation
- Six automated tests passed (permanent link, immutable mutation payload, device states, destination validation, roles and route matching).
- A temporary account created a business, branch and assigned NFC + QR device through the UI; records read back after refresh.
- A destination change produced exactly two history entries (initial destination plus change). QR download succeeded. Deactivation preserved the public URL and recorded inventory movement.
- Operator edited a record and read it back; owner-only staff creation UI was absent. A signed-in account without roles was denied by the protected server function. Signed-out navigation led to /auth.
- Desktop and 390px mobile screenshots reviewed; page widths matched the viewport, without page-level horizontal scrolling.
- All ten private tables have RLS; anonymous execution is revoked. The three remaining linter warnings are intentional authenticated permission helpers and the role-checked SQL summary function.
- All temporary operational rows and audit records were removed after testing. Account creation/sign-in for the actual owner, social provider round-trips, recovery email delivery and production redirects remain unverified.
