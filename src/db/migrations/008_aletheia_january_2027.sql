-- A returning attendee needs a new event ID. Keep November receipts and payments intact.
WITH previous_session AS (
  UPDATE events
  SET status = 'closed', updated_at = NOW()
  WHERE slug = 'alethia' AND status = 'open'
    AND starts_at = TIMESTAMPTZ '2026-11-07 00:00:00+00'
)
INSERT INTO events (
  slug, title, starts_at, ends_at, status, amount_minor, currency,
  payment_required, registration_deadline
)
VALUES (
  'aletheia-2027-01', 'Aletheia Training Conference — January 2027',
  '2027-01-21 19:00:00+05:30', '2027-01-27 21:00:00+05:30',
  'open', 75000, 'INR', TRUE, '2027-01-27 21:00:00+05:30'
)
ON CONFLICT (slug) DO NOTHING;
