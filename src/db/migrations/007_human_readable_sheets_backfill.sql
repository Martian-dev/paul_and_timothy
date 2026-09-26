INSERT INTO google_sheets_sync_queue (entity_type, entity_id)
SELECT 'contact_enquiry', id
FROM contact_enquiries
ON CONFLICT (entity_type, entity_id) DO UPDATE SET
  status = 'pending',
  available_at = NOW(),
  last_error = NULL,
  processed_at = NULL,
  updated_at = NOW();

INSERT INTO google_sheets_sync_queue (entity_type, entity_id)
SELECT 'partnership_submission', id
FROM partnership_submissions
ON CONFLICT (entity_type, entity_id) DO UPDATE SET
  status = 'pending',
  available_at = NOW(),
  last_error = NULL,
  processed_at = NULL,
  updated_at = NOW();

INSERT INTO google_sheets_sync_queue (entity_type, entity_id)
SELECT 'partnership_contribution', id
FROM partnership_payment_attempts
ON CONFLICT (entity_type, entity_id) DO UPDATE SET
  status = 'pending',
  available_at = NOW(),
  last_error = NULL,
  processed_at = NULL,
  updated_at = NOW();

INSERT INTO google_sheets_sync_queue (entity_type, entity_id)
SELECT 'event_registration', id
FROM event_registrations
ON CONFLICT (entity_type, entity_id) DO UPDATE SET
  status = 'pending',
  available_at = NOW(),
  last_error = NULL,
  processed_at = NULL,
  updated_at = NOW();

INSERT INTO google_sheets_sync_queue (entity_type, entity_id)
SELECT 'assessment_result', id
FROM assessment_results
ON CONFLICT (entity_type, entity_id) DO UPDATE SET
  status = 'pending',
  available_at = NOW(),
  last_error = NULL,
  processed_at = NULL,
  updated_at = NOW();

INSERT INTO google_sheets_sync_queue (entity_type, entity_id)
SELECT 'feedback_submission', id
FROM feedback_submissions
ON CONFLICT (entity_type, entity_id) DO UPDATE SET
  status = 'pending',
  available_at = NOW(),
  last_error = NULL,
  processed_at = NULL,
  updated_at = NOW();
