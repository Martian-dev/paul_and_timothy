CREATE TABLE IF NOT EXISTS contact_enquiries (
  id UUID PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  email TEXT,
  country TEXT NOT NULL,
  city TEXT NOT NULL,
  enquiry_type TEXT NOT NULL CHECK (
    enquiry_type IN ('course', 'mentorship', 'assessment', 'partnership', 'general')
  ),
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS partnership_submissions (
  id UUID PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  interest TEXT NOT NULL CHECK (
    interest IN ('Prayer network', 'Host a training', 'Give', 'Something else')
  ),
  message TEXT NOT NULL DEFAULT '',
  wants_to_give BOOLEAN NOT NULL DEFAULT FALSE,
  intended_amount_minor BIGINT CHECK (intended_amount_minor IS NULL OR intended_amount_minor > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  payment_status TEXT NOT NULL DEFAULT 'none' CHECK (
    payment_status IN ('none', 'pending', 'authorized', 'paid', 'failed', 'refund_pending', 'refunded', 'disputed')
  ),
  receipt_number TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (wants_to_give = FALSE AND intended_amount_minor IS NULL)
    OR (wants_to_give = TRUE AND intended_amount_minor IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS partnership_payment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES partnership_submissions(id) ON DELETE CASCADE,
  client_idempotency_key TEXT NOT NULL,
  receipt TEXT NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'creating' CHECK (
    status IN (
      'creating',
      'created',
      'authorized',
      'captured',
      'failed',
      'refund_pending',
      'refunded',
      'refund_failed',
      'disputed'
    )
  ),
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  razorpay_signature TEXT,
  payment_method TEXT,
  failure_code TEXT,
  failure_description TEXT,
  razorpay_refund_id TEXT,
  raw_payment JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  authorized_at TIMESTAMPTZ,
  captured_at TIMESTAMPTZ,
  refunded_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (submission_id, client_idempotency_key),
  UNIQUE (razorpay_order_id),
  UNIQUE (razorpay_payment_id)
);

CREATE INDEX IF NOT EXISTS partnership_payment_attempts_submission_id_idx
  ON partnership_payment_attempts(submission_id);
CREATE INDEX IF NOT EXISTS partnership_payment_attempts_status_idx
  ON partnership_payment_attempts(status);
CREATE UNIQUE INDEX IF NOT EXISTS partnership_payment_attempts_receipt_idx
  ON partnership_payment_attempts(receipt);
CREATE UNIQUE INDEX IF NOT EXISTS partnership_payment_attempts_one_captured_idx
  ON partnership_payment_attempts(submission_id)
  WHERE status = 'captured';
CREATE UNIQUE INDEX IF NOT EXISTS partnership_payment_attempts_one_open_idx
  ON partnership_payment_attempts(submission_id)
  WHERE status IN ('creating', 'created', 'authorized');

CREATE TABLE IF NOT EXISTS feedback_submissions (
  id UUID PRIMARY KEY,
  feedback_type TEXT NOT NULL,
  related_item TEXT NOT NULL DEFAULT '',
  full_name TEXT NOT NULL,
  email TEXT,
  rating INTEGER CHECK (rating IS NULL OR rating BETWEEN 1 AND 5),
  feedback TEXT NOT NULL,
  permission_to_contact BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS google_sheets_sync_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (
    entity_type IN (
      'contact_enquiry',
      'partnership_submission',
      'partnership_contribution',
      'event_registration',
      'assessment_result',
      'feedback_submission'
    )
  ),
  entity_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'processing', 'completed', 'failed')
  ),
  attempts INTEGER NOT NULL DEFAULT 0,
  available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ,
  UNIQUE (entity_type, entity_id)
);

CREATE INDEX IF NOT EXISTS google_sheets_sync_queue_ready_idx
  ON google_sheets_sync_queue(status, available_at);

INSERT INTO google_sheets_sync_queue (entity_type, entity_id)
SELECT 'event_registration', id
FROM event_registrations
ON CONFLICT (entity_type, entity_id) DO NOTHING;

INSERT INTO google_sheets_sync_queue (entity_type, entity_id)
SELECT 'assessment_result', id
FROM assessment_results
ON CONFLICT (entity_type, entity_id) DO NOTHING;
