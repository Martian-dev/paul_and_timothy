npm install
npm run dev

## Courses and the LMS

Keep `VITE_LMS_ENABLED=false` until the LMS is ready. For local integration, install the website dependencies and start `bun run dev:checkout` in the companion LMS checkout. In a second LMS terminal run `bun run dev:website /path/to/paul_and_timothy`. Open [Courses](http://localhost:5174/courses). The launcher uses the LMS development Clerk keys and database URL for the website process. Profile sync can update development Neon. The course database is disposable.

For release, compare [the website production template](.env.production.example) with the existing Vercel project settings. Keep the existing event webhook and site credentials in place. Use Node 24 and run `bun install --frozen-lockfile`, `npm test` and `bun run build`. The LMS project needs its own production template.

Follow the LMS repository’s `docs/deploy.md`. Add both Vercel rewrites for `/learn` and `/learn/:path*` targeting the stable LMS host. Use the same production Clerk instance and Neon branch, with separate database roles. Confirm the course is published and the shared host serves the course page. Then set `VITE_LMS_ENABLED=true` on the website and rebuild. This enables My Courses and routes the old Bible Explosion page to the combined page. Disable and rebuild before removing the proxy.

Keep `src/components/brand-navigation.tsx` in sync with the LMS. Each app supplies its own links and session controls.

## Database

The app uses Neon Postgres for application data and Clerk for authentication.
Set `DATABASE_URL` in `.env.local`, then apply the schema and Aletheia seed event:

```bash
npm run db:migrate
```

The prebuilt Clerk pages are mounted at `/sign-in` and `/sign-up`. Keep the
`VITE_CLERK_SIGN_IN_URL` and `VITE_CLERK_SIGN_UP_URL` values in sync with those
paths (the defaults are included in `.env.example`) so return-to-page redirects
continue to work.

Authenticated users are synchronized into `app_users`. Event registrations are
stored in `event_registrations`, keyed by the Clerk user and event. Payment
attempts and webhook deliveries are retained in `event_payment_attempts` and
`razorpay_webhook_events` so callbacks can be retried and reconciled safely.

## Razorpay configuration

Set these server-side environment variables in `.env.local` and in the
production deployment. Never expose the secret values to browser code:

```bash
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
CRON_SECRET=...
ADMIN_CLERK_USER_IDS=user_...[,user_...]
```

`ADMIN_CLERK_USER_IDS` is a comma-separated allowlist for the server-side
refund operation. Keep it limited to trusted operations accounts; it is not a
browser role or a value supplied by the customer.

The Aletheia migration intentionally seeds `amount_minor = 0` as a safe
placeholder. Before accepting payments, update the event with the real price
in the smallest currency unit and confirm the currency, for example:

```sql
UPDATE events
SET amount_minor = 150000, currency = 'INR', payment_required = TRUE
WHERE slug = 'alethia';
```

Configure Razorpay Dashboard automatic capture and subscribe the live and test
webhook endpoints separately. The webhook endpoint is:

```text
POST /api/razorpay/webhook
```

The reconciliation job is registered through Nitro's Vercel-native
`scheduledTasks` configuration in `vite.config.ts`. Nitro emits a Vercel Cron
job that invokes `/_vercel/cron` once per day at 03:00 UTC. This is intentionally
a daily safety net so the project stays within Vercel Hobby's free-tier cron
limit; Razorpay webhooks remain the primary near-real-time confirmation path.
The underlying reconciliation endpoint can also be called by another trusted
scheduler. It accepts an authenticated GET or POST request with
`Authorization: Bearer $CRON_SECRET`:

Each run checks at most 25 payment attempts. Unresolved attempts remain in the
queue for the next run, keeping the fallback within free-tier function limits.

```text
POST /api/razorpay/reconcile
```

Run database migrations after pulling the payment changes:

```bash
npm run db:migrate
```

## Google Sheets admin view

Form submissions remain safely stored in Postgres and are mirrored to one
Google Sheets workbook for day-to-day administration. Configure these
server-side variables locally and in production:

```bash
GOOGLE_SHEETS_SPREADSHEET_ID=...
GOOGLE_SERVICE_ACCOUNT_EMAIL=...@....iam.gserviceaccount.com
GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

Enable the Google Sheets API and share only the target workbook with the
service-account email as an editor. Initialize or repair the expected tabs and
headers without overwriting existing rows:

```bash
npm run sheets:init
```

New writes attempt to update Sheets immediately. Failures remain in
`google_sheets_sync_queue` and are retried by the daily Nitro task. Spreadsheet
columns intended for staff workflow (`status`, `assigned_to`, and
`admin_notes`) are not overwritten when application-owned values are updated.
Payment credentials, signatures, and raw webhook payloads are never exported.
Assessment and event-questionnaire data is rendered as labelled, wrapped text
with friendly answer names and score summaries; raw JSON is retained only in
Postgres. Technical record identifiers are hidden in the workbook but remain
available to the sync process.

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
