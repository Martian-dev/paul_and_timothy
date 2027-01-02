npm install
npm run dev

## Courses and the LMS

Keep `VITE_LMS_ENABLED=false` until the LMS is ready. For local integration, install the website dependencies and start `bun run dev:checkout` in the companion LMS checkout. In a second LMS terminal run `bun run dev:website /path/to/paul_and_timothy`. Open [Courses](http://localhost:5174/courses). The launcher uses the LMS development Clerk keys and database URL for the website process. Profile sync can update development Neon. The course database is disposable.

For release, compare [the website production template](.env.production.example) with the existing Vercel project settings. Keep the existing event webhook and site credentials in place. Use Node 24 and run `bun install --frozen-lockfile`, `npm test` and `bun run build`. The LMS project needs its own production template.

### Vercel release order

The Vercel website uses npm. Keep both lockfiles committed. For an npm rehearsal run `npm ci`, `npm test` and `npm run build` on Node 24. The Nitro preset in `vite.config.ts` generates both external rewrites before the website catch-all. Avoid adding duplicate rules to `vercel.json`.

1. Deploy the website with `LMS_PROXY_ENABLED=false` and `VITE_LMS_ENABLED=false`. Both default to off. The existing course overview stays available. Check the local production build with `node scripts/check-lms-routes.mjs off`.
2. Confirm that `pandtcourses.vercel.app` is the final LMS project. Use the same production Clerk instance and Neon branch, with separate database roles. Keep test credentials and elevated database logins off Vercel.
3. Set `LMS_PROXY_ENABLED=true` in the **website** Vercel environment. Leave `VITE_LMS_ENABLED=false` and redeploy. Check the generated routes locally with `LMS_PROXY_ENABLED=true npm run build` followed by `node scripts/check-lms-routes.mjs on`. On the shared host expect `/learn/logo_colored_text.webp` to return a WebP image and the unsigned `/learn/api/internal/cron/sweep` to return HTTP 401 with JSON. The website webhook stays at `/api/razorpay/webhook`.
4. Once Bible Explosion is published, verify the course page, sign-in return and sign-out through the shared domain. Then keep the proxy on, set `VITE_LMS_ENABLED=true` and redeploy. This enables My Courses and routes the old Bible Explosion link to the combined page. Follow the LMS repository’s `docs/deploy.md` for checkout readiness.
5. To roll back discovery, disable `VITE_LMS_ENABLED` first and rebuild. Keep the proxy running while enrolled learners or payment callbacks need it.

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

Migration 008 closes November registration and opens Aletheia for January 21–27,
2027, from 7 to 9 PM IST on Zoom. The fee is ₹750 (75,000 paise). Apply it
before deploying the new registration link, `/register?event=aletheia-2027-01`.
Use a new event slug for each session so repeat attendees can register and old
receipts keep their dates and prices. Update `src/data/aletheia.ts` alongside
the migration. Keep earlier codes in the questionnaire mapping for Sheets.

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
