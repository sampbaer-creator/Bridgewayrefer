# API contract policy and change register

The Next.js frontend and the ASP.NET Core API share an implicit contract (untyped JSON). Backend work must not break it.

## Rules

1. **No breaking change without explicit owner approval and coordination with the frontend lane.** Breaking means removing or
   renaming a field, changing a type or status code, changing an endpoint's authorization outcome for existing roles, or
   adding a required request field.
2. Additive changes (new optional response fields, new endpoints) are allowed but must be registered below before merge.
3. Existing public identifiers are frozen: `/r/{code}`, `/p/{businessId}`, `card.url`, the card code format
   `^[A-Za-z0-9_-]{8,80}$`, and the `submissionId` idempotency fields of `/api/referrals` and `/api/demo-requests`.
4. Customer acquisition journeys (setup links issued at `/api/admin/onboarding` or by the demo email, completed at
   `/api/onboarding/*`; self-serve `/api/signup` is closed) must not gain new mandatory fields or activation requirements without approval and a verification
   of the journey end to end.
5. Each backend PR that touches a response shape adds or updates a row here and notes the coordination needed.

## Change register

The table includes proposals and locally implemented changes. None of the integration changes have been released.

| ID | Endpoint | Change | Kind | Frontend work needed | Approval |
|---|---|---|---|---|---|
| I-OFFICE-1 | `GET /api/staff/referrals` | Optional `office` filter applies to rows and status counts | additive | receiving office selector | locally implemented |
| I-TEST-1 | `GET /api/admin/businesses/{id}` | `lastTestReferral` returns a workspace-scoped activation receipt or null | additive | activation checklist | locally implemented |
| I-BILL-1 | `GET /api/staff/billing` | Configured price plus nullable billed location count, verified unit price and recurring monthly amount | additive | separate configured and verified amounts | locally implemented |
| I-BILL-2 | `POST /api/stripe/webhook` | Retains verified subscription quantity, records unapplied events, retries transient storage failures | reliability | none | locally implemented |
| I-NFC-1 | `PATCH /api/admin/cards/{code}` | Optional `retire` flag for inactive cards, retaining identifiers and history | additive | authorized admin action | locally implemented |
| I-SUP-1 | `/api/admin/businesses/{id}/support-access` | Masked inspection with actor binding, short-lived cookie and audited start, read and end | additive | replaces platform shortcut | locally implemented |
| I-SUP-2 | `/api/staff/*` | Staff routes require an actual membership, including for platform admins | approved security authorization change | use scoped inspection | locally implemented |
| I-REPORT-1 | `GET /api/staff/analytics` | Adds receiving-office attribution and grouped yearly/all-time results | additive | reporting period selector | locally implemented |
| I-DIRECTORY-1 | `GET /api/admin/offices`, `POST/PATCH /api/admin/businesses/{id}/directory/*` | Paged platform office list, office creation and ETag-protected intake toggles | additive | platform directory | locally implemented |
| I-FINANCE-1 | `GET /api/admin/financial` | Nullable actual recurring amounts, paged Stripe reads and report-only quantity review | additive with explicit unavailable value | dashboard never maps missing values to zero | locally implemented |
| I-ALERTS-1 | `GET /api/admin/notification-health` | Exhausted referral notifications by business, without message details | additive | website status | locally implemented |
| I-SETUP-1 | `POST /api/onboarding/start` | Exchanges the demo email's request ID and token for a workspace ID, creating the workspace on first use | additive | `/onboard#request=&token=` | approved by owner 2026-12-28 |
| I-SALES-1 | `GET /api/sales/requests`, `PATCH /api/sales/requests/{id}` | Salespeople and platform admins read every walkthrough request and, with its ETag, change contacted, name, business, email, phone or notes. `GET /api/admin/demo-requests` rows gain `etag` | additive | Requests on `/sales` | requested by owner 2026-12-29 |
| P-RATE-1 | `POST /api/referrals` | A 429 response gains a `retryAfterSeconds` field | additive | show retry guidance; keep the same `submissionId` | locally implemented for referrals |
| P-SUP-1 | `GET /api/staff/referrals*` for a support session | Responses keep the same shape but name, email, phone and notes are masked | behavioural, shape-preserving | show a "support session" banner and masked values | pending |
| P-SUP-2 | new `POST/DELETE /api/platform-admin/businesses/{id}/support-access` | grant, elevate, end a support session | additive | grant and elevation dialog | pending |
| P-BILL-1 | `GET /api/admin/billing-anomalies` | Latest 25 unapplied Stripe events, with no request payload or raw Stripe identifiers | additive | Financial disclosure | locally implemented |
| P-MAIL-1 | `GET /api/staff/alerts` | add `failedCount`, `lastFailureAt` | additive | dashboard banner for failed notifications | pending |
