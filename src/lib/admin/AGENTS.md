# Operational data rules
- Lot details use a role-checked RPC; physical receipts drive partial/full status and unit cost derives from total/quantity. Why: manufacturing data must agree with real stock.
- Capture movement states/operator and latest movement in database triggers; paginate history and leave unknown legacy fields null. Why: every write path needs truthful provenance.
- Analytics uses a role-checked SQL aggregate over event-time establishment/branch snapshots and inclusive UTC dates. Why: reassignment must not move historical accesses to another customer.