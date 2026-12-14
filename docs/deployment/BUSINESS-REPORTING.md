# Private business reporting (operator CLI)

This report never runs migrations, never calls a payment or AI provider, and never exposes an HTTP endpoint. Use an independently provisioned SELECT-only PostgreSQL reporting credential in REPORT_DATABASE_URL. Do not paste the URL into chat or commit it. The query uses a repeatable-read read-only transaction.

Example (UTC range, end exclusive):
```sh
npm run report:business -- --from 2026-12-01 --to 2026-12-08
npm run report:business -- --from 2026-12-01 --to 2026-12-08 --fee-bps 390 --fee-fixed-minor 50
```
The second command illustrates a 3.9% + USD 0.50 hypothetical fee per applied purchase. It is not a verified Waffo tariff; the scenario ignores fee refunds, settlement and FX. The operator may redirect the aggregate JSON to a protected local file.

- Payments: purchase and full refund ledger events joined to their original Waffo orders by user and idempotency key, based on ledger posting date. Currency is never mixed. Pending/refunded-before-grant and mock payments are not booked. Manual-review events and unmatched ledger records are separately counted. This is applied order subtotal cash-flow evidence, not audited revenue.
- Generations: creation cohort by media/mode/status/mock; captured real credit charges by capture date, split welcome vs non-promotional. Provider cost bound on successful captured jobs and existing user-budget spent are separate, not additive; the latter may contain billed failures and historical accounting gaps.
- Actual profit and actual payment/provider costs are intentionally null. Reconcile provider invoices, settlement fees, reversals, taxes, FX and hosting before computing true net income. No user IDs, email addresses, order IDs, prompts or payment tokens appear in the report.
- Production reporting requires migrated schema through 011 and an operator-approved reporting role. No production database access or scheduler setup is performed by this change.
