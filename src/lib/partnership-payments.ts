import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getDb } from "@/db/client";
import { queueGoogleSheetsSync, syncGoogleSheetsEntityBestEffort } from "@/lib/google-sheets-sync";

type DatabaseRow = Record<string, unknown>;

export type PartnerPaymentOrderResult = {
  submissionId: string;
  paymentAttemptId: string;
  orderId: string;
  amountMinor: number;
  currency: string;
  keyId: string;
  receipt: string;
  alreadyPaid: boolean;
};

export type PartnerPaymentVerificationResult = {
  submissionId: string;
  paymentAttemptId: string;
  status:
    | "created"
    | "authorized"
    | "captured"
    | "failed"
    | "refund_pending"
    | "refunded"
    | "refund_failed"
    | "disputed";
  receiptNumber: string | null;
};

const paymentOrderSchema = z.object({
  submissionId: z.string().uuid(),
  clientIdempotencyKey: z.string().trim().min(16).max(128),
});

function createGivingReceiptReference() {
  return `PTTC-GIVE-${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`;
}

function paymentAuditSnapshot(payment: Record<string, unknown> | undefined) {
  if (!payment) return null;
  const allowedFields = [
    "id",
    "order_id",
    "amount",
    "currency",
    "status",
    "method",
    "captured",
    "amount_refunded",
    "refund_status",
    "error_code",
    "error_description",
    "created_at",
  ];
  return Object.fromEntries(
    allowedFields
      .filter((field) => payment[field] !== undefined)
      .map((field) => [field, payment[field]]),
  );
}

function orderResult(
  row: DatabaseRow,
  keyId: string,
  alreadyPaid = false,
): PartnerPaymentOrderResult {
  return {
    submissionId: row.submission_id as string,
    paymentAttemptId: alreadyPaid ? "" : (row.id as string),
    orderId: alreadyPaid ? "" : (row.razorpay_order_id as string),
    amountMinor: Number(row.amount_minor),
    currency: row.currency as string,
    keyId: alreadyPaid ? "" : keyId,
    receipt: alreadyPaid ? "" : (row.receipt as string),
    alreadyPaid,
  };
}

export const createPartnerPaymentOrder = createServerFn({ method: "POST" })
  .validator(paymentOrderSchema)
  .handler(async ({ data }): Promise<PartnerPaymentOrderResult> => {
    const sql = getDb();
    const submissionRows = (await sql`
      SELECT id AS submission_id, intended_amount_minor AS amount_minor, currency,
             wants_to_give, payment_status
      FROM partnership_submissions
      WHERE id = ${data.submissionId}
      LIMIT 1
    `) as unknown as DatabaseRow[];
    const submission = submissionRows[0];
    if (!submission) throw new Error("PARTNERSHIP_SUBMISSION_NOT_FOUND");
    if (!submission.wants_to_give || Number(submission.amount_minor ?? 0) <= 0) {
      throw new Error("CONTRIBUTION_AMOUNT_REQUIRED");
    }
    const {
      createRazorpayOrder,
      fetchRazorpayOrdersByReceipt,
      getRazorpayKeyId,
      RazorpayApiError,
    } = await import("@/lib/razorpay.server");
    if (submission.payment_status === "paid") {
      return orderResult(submission, getRazorpayKeyId(), true);
    }
    if (["refund_pending", "refunded", "disputed"].includes(String(submission.payment_status))) {
      throw new Error("PAYMENT_NOT_AVAILABLE");
    }

    const existingRows = (await sql`
      SELECT id, submission_id, receipt, amount_minor, currency, razorpay_order_id
      FROM partnership_payment_attempts
      WHERE submission_id = ${data.submissionId}
        AND client_idempotency_key = ${data.clientIdempotencyKey}
      LIMIT 1
    `) as unknown as DatabaseRow[];
    if (existingRows[0]?.razorpay_order_id) {
      return orderResult(existingRows[0], getRazorpayKeyId());
    }

    const reusableRows = (await sql`
      SELECT id, submission_id, receipt, amount_minor, currency, razorpay_order_id
      FROM partnership_payment_attempts
      WHERE submission_id = ${data.submissionId}
        AND status = 'failed'
        AND razorpay_order_id IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM partnership_payment_attempts AS open_attempts
          WHERE open_attempts.submission_id = ${data.submissionId}
            AND open_attempts.status IN ('creating', 'created', 'authorized')
        )
      ORDER BY created_at DESC
      LIMIT 1
    `) as unknown as DatabaseRow[];
    if (reusableRows[0]) return orderResult(reusableRows[0], getRazorpayKeyId());

    const openRows = (await sql`
      SELECT id, submission_id, receipt, amount_minor, currency, status,
             razorpay_order_id, created_at
      FROM partnership_payment_attempts
      WHERE submission_id = ${data.submissionId}
        AND status IN ('creating', 'created', 'authorized')
      ORDER BY created_at DESC
      LIMIT 1
    `) as unknown as DatabaseRow[];
    const open = openRows[0];
    if (open?.razorpay_order_id) return orderResult(open, getRazorpayKeyId());
    if (open) {
      const stale =
        open.status === "creating" &&
        new Date(String(open.created_at)).getTime() < Date.now() - 10 * 60 * 1000;
      if (!stale) throw new Error("PAYMENT_ATTEMPT_IN_PROGRESS");
      let recoveredOrder;
      try {
        recoveredOrder = (await fetchRazorpayOrdersByReceipt(open.receipt as string)).find(
          (candidate) =>
            candidate.amount === Number(open.amount_minor) && candidate.currency === open.currency,
        );
      } catch {
        // A provider outage makes this attempt uncertain. Never create a
        // second payable order until recovery can prove the first one absent.
        throw new Error("PAYMENT_STATUS_UNCONFIRMED");
      }
      if (recoveredOrder) {
        await sql`
          UPDATE partnership_payment_attempts
          SET status = 'created', razorpay_order_id = ${recoveredOrder.id}, updated_at = NOW()
          WHERE id = ${open.id as string} AND status = 'creating' AND razorpay_order_id IS NULL
        `;
        return orderResult({ ...open, razorpay_order_id: recoveredOrder.id }, getRazorpayKeyId());
      }
      await sql.transaction((tx) => [
        tx`
          UPDATE partnership_payment_attempts
          SET status = 'failed', failure_code = 'ORDER_CREATION_TIMEOUT', updated_at = NOW()
          WHERE id = ${open.id as string} AND status = 'creating' AND razorpay_order_id IS NULL
        `,
        tx`
          UPDATE partnership_submissions
          SET payment_status = 'failed', updated_at = NOW()
          WHERE id = ${data.submissionId} AND payment_status <> 'paid'
        `,
      ]);
      await Promise.all([
        syncGoogleSheetsEntityBestEffort("partnership_submission", data.submissionId),
        syncGoogleSheetsEntityBestEffort("partnership_contribution", open.id as string),
      ]);
    }

    const receipt = createGivingReceiptReference();
    const inserted = (await sql`
      INSERT INTO partnership_payment_attempts (
        submission_id, client_idempotency_key, receipt, amount_minor, currency
      )
      VALUES (
        ${data.submissionId}, ${data.clientIdempotencyKey}, ${receipt},
        ${Number(submission.amount_minor)}, ${submission.currency as string}
      )
      ON CONFLICT (submission_id, client_idempotency_key) DO NOTHING
      RETURNING id
    `) as unknown as DatabaseRow[];
    if (!inserted[0]?.id) throw new Error("PAYMENT_ATTEMPT_IN_PROGRESS");
    const attemptId = inserted[0].id as string;
    // Queue immediately so a process interruption still leaves the new attempt
    // visible to the scheduled exporter.
    await queueGoogleSheetsSync("partnership_contribution", attemptId);

    let order: Awaited<ReturnType<typeof createRazorpayOrder>>;
    try {
      order = await createRazorpayOrder({
        amount: Number(submission.amount_minor),
        currency: submission.currency as string,
        receipt,
        paymentAttemptId: attemptId,
        partnershipSubmissionId: data.submissionId,
      });
      if (
        order.amount !== Number(submission.amount_minor) ||
        order.currency !== submission.currency
      ) {
        throw new Error("PAYMENT_ORDER_DETAILS_MISMATCH");
      }
    } catch (error) {
      try {
        const recovered = (await fetchRazorpayOrdersByReceipt(receipt)).find(
          (candidate) =>
            candidate.amount === Number(submission.amount_minor) &&
            candidate.currency === submission.currency,
        );
        if (recovered) {
          order = recovered;
        } else {
          throw error;
        }
      } catch {
        const providerAuthFailed = error instanceof RazorpayApiError && error.status === 401;
        await sql.transaction((tx) => [
          tx`
            UPDATE partnership_payment_attempts
            SET status = 'failed',
                failure_code = ${providerAuthFailed ? "RAZORPAY_AUTH_FAILED" : "ORDER_CREATION_FAILED"},
                failure_description = ${providerAuthFailed ? "Razorpay credentials are invalid or expired" : "Razorpay order creation failed"},
                updated_at = NOW()
            WHERE id = ${attemptId} AND status = 'creating'
          `,
          tx`
            UPDATE partnership_submissions
            SET payment_status = 'failed', updated_at = NOW()
            WHERE id = ${data.submissionId} AND payment_status <> 'paid'
          `,
        ]);
        await Promise.all([
          syncGoogleSheetsEntityBestEffort("partnership_submission", data.submissionId),
          syncGoogleSheetsEntityBestEffort("partnership_contribution", attemptId),
        ]);
        throw new Error(
          providerAuthFailed ? "PAYMENT_PROVIDER_AUTH_FAILED" : "PAYMENT_ORDER_FAILED",
        );
      }
    }

    let persisted = false;
    for (
      let persistenceAttempt = 0;
      persistenceAttempt < 3 && !persisted;
      persistenceAttempt += 1
    ) {
      try {
        await sql.transaction((tx) => [
          tx`
            UPDATE partnership_payment_attempts
            SET status = 'created', razorpay_order_id = ${order.id}, updated_at = NOW()
            WHERE id = ${attemptId} AND status = 'creating'
          `,
          tx`
            UPDATE partnership_submissions
            SET payment_status = 'pending', updated_at = NOW()
            WHERE id = ${data.submissionId} AND payment_status <> 'paid'
          `,
        ]);
        persisted = true;
      } catch {
        if (persistenceAttempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 100 * 2 ** persistenceAttempt));
        }
      }
    }
    if (!persisted) throw new Error("PAYMENT_ORDER_PERSIST_FAILED");

    await Promise.all([
      syncGoogleSheetsEntityBestEffort("partnership_submission", data.submissionId),
      syncGoogleSheetsEntityBestEffort("partnership_contribution", attemptId),
    ]);
    return {
      submissionId: data.submissionId,
      paymentAttemptId: attemptId,
      orderId: order.id,
      amountMinor: order.amount,
      currency: order.currency,
      keyId: getRazorpayKeyId(),
      receipt,
      alreadyPaid: false,
    };
  });

async function applyPartnerPaymentState(input: {
  attemptId: string;
  status:
    | "authorized"
    | "captured"
    | "failed"
    | "refund_pending"
    | "refunded"
    | "refund_failed"
    | "disputed";
  paymentId?: string;
  orderId?: string;
  signature?: string;
  payment?: Record<string, unknown>;
  failureCode?: string | null;
  failureDescription?: string | null;
  refundId?: string | null;
  resolveDispute?: boolean;
}) {
  const sql = getDb();
  const paymentJson = paymentAuditSnapshot(input.payment);
  await sql.transaction((tx) => [
    tx`
      UPDATE partnership_payment_attempts
      SET status = CASE
            WHEN status = 'refunded' THEN status
            WHEN status IN ('refund_pending', 'refund_failed', 'disputed')
              AND NOT ${input.resolveDispute === true}
              AND ${input.status} NOT IN ('refund_pending', 'refund_failed', 'refunded', 'disputed') THEN status
            WHEN ${input.status} IN ('refunded', 'refund_pending', 'refund_failed', 'disputed') THEN ${input.status}
            WHEN status = 'captured' THEN status
            WHEN ${input.status} = 'captured' THEN 'captured'
            WHEN ${input.status} = 'authorized' AND status = 'failed' THEN 'authorized'
            ELSE ${input.status}
          END,
          razorpay_payment_id = COALESCE(${input.paymentId ?? null}, razorpay_payment_id),
          razorpay_order_id = COALESCE(${input.orderId ?? null}, razorpay_order_id),
          razorpay_signature = COALESCE(${input.signature ?? null}, razorpay_signature),
          razorpay_refund_id = COALESCE(${input.refundId ?? null}, razorpay_refund_id),
          failure_code = COALESCE(${input.failureCode ?? null}, failure_code),
          failure_description = COALESCE(${input.failureDescription ?? null}, failure_description),
          payment_method = COALESCE(${typeof input.payment?.method === "string" ? input.payment.method : null}, payment_method),
          raw_payment = COALESCE(${paymentJson ? JSON.stringify(paymentJson) : null}::jsonb, raw_payment),
          authorized_at = CASE WHEN ${input.status} = 'authorized' THEN COALESCE(authorized_at, NOW()) ELSE authorized_at END,
          captured_at = CASE WHEN ${input.status} = 'captured' THEN COALESCE(captured_at, NOW()) ELSE captured_at END,
          refunded_at = CASE WHEN ${input.status} = 'refunded' THEN COALESCE(refunded_at, NOW()) ELSE refunded_at END,
          updated_at = NOW()
      WHERE id = ${input.attemptId}
    `,
    tx`
      UPDATE partnership_submissions AS submissions
      SET payment_status = CASE
            WHEN attempts.status = 'captured' THEN 'paid'
            WHEN attempts.status = 'authorized' THEN 'authorized'
            WHEN attempts.status = 'failed' THEN 'failed'
            WHEN attempts.status = 'refunded' THEN 'refunded'
            WHEN attempts.status IN ('refund_pending', 'refund_failed') THEN 'refund_pending'
            WHEN attempts.status = 'disputed' THEN 'disputed'
            ELSE submissions.payment_status
          END,
          receipt_number = CASE
            WHEN attempts.status = 'captured' THEN COALESCE(submissions.receipt_number, attempts.receipt)
            ELSE submissions.receipt_number
          END,
          updated_at = NOW()
      FROM partnership_payment_attempts AS attempts
      WHERE submissions.id = attempts.submission_id AND attempts.id = ${input.attemptId}
    `,
  ]);

  const rows = (await sql`
    SELECT attempts.id, attempts.status, submissions.id AS submission_id,
           submissions.receipt_number
    FROM partnership_payment_attempts AS attempts
    INNER JOIN partnership_submissions AS submissions ON submissions.id = attempts.submission_id
    WHERE attempts.id = ${input.attemptId}
    LIMIT 1
  `) as unknown as DatabaseRow[];
  const row = rows[0];
  if (!row) throw new Error("PARTNER_PAYMENT_ATTEMPT_NOT_FOUND");
  await Promise.all([
    syncGoogleSheetsEntityBestEffort("partnership_submission", row.submission_id as string),
    syncGoogleSheetsEntityBestEffort("partnership_contribution", row.id as string),
  ]);
  return {
    submissionId: row.submission_id as string,
    paymentAttemptId: row.id as string,
    status: row.status as PartnerPaymentVerificationResult["status"],
    receiptNumber: (row.receipt_number as string | null) ?? null,
  };
}

export const verifyPartnerPayment = createServerFn({ method: "POST" })
  .validator(
    z.object({
      paymentAttemptId: z.string().uuid(),
      razorpayPaymentId: z.string().trim().min(1).max(100),
      razorpayOrderId: z.string().trim().min(1).max(100),
      razorpaySignature: z.string().trim().min(1).max(200),
    }),
  )
  .handler(async ({ data }): Promise<PartnerPaymentVerificationResult> => {
    const sql = getDb();
    const rows = (await sql`
      SELECT id, submission_id, razorpay_order_id, amount_minor, currency, status
      FROM partnership_payment_attempts
      WHERE id = ${data.paymentAttemptId}
      LIMIT 1
    `) as unknown as DatabaseRow[];
    const attempt = rows[0];
    if (!attempt) throw new Error("PARTNER_PAYMENT_ATTEMPT_NOT_FOUND");
    if (attempt.razorpay_order_id !== data.razorpayOrderId) {
      throw new Error("PAYMENT_ORDER_MISMATCH");
    }
    if (attempt.status === "captured") {
      return applyPartnerPaymentState({ attemptId: data.paymentAttemptId, status: "captured" });
    }

    const { fetchRazorpayPayment, verifyPaymentSignature } = await import("@/lib/razorpay.server");
    if (
      !verifyPaymentSignature({
        orderId: data.razorpayOrderId,
        paymentId: data.razorpayPaymentId,
        signature: data.razorpaySignature,
      })
    ) {
      throw new Error("PAYMENT_SIGNATURE_INVALID");
    }
    const payment = await fetchRazorpayPayment(data.razorpayPaymentId);
    if (
      payment.order_id !== attempt.razorpay_order_id ||
      payment.amount !== Number(attempt.amount_minor) ||
      payment.currency !== attempt.currency
    ) {
      throw new Error("PAYMENT_DETAILS_MISMATCH");
    }
    const status =
      payment.status === "captured"
        ? "captured"
        : payment.status === "authorized"
          ? "authorized"
          : payment.status === "failed"
            ? "failed"
            : payment.status === "refunded"
              ? "refunded"
              : "created";
    if (status === "created") throw new Error("PAYMENT_STATUS_UNCONFIRMED");
    return applyPartnerPaymentState({
      attemptId: data.paymentAttemptId,
      status,
      paymentId: data.razorpayPaymentId,
      orderId: data.razorpayOrderId,
      signature: data.razorpaySignature,
      payment: payment as unknown as Record<string, unknown>,
      failureCode: payment.error_code,
      failureDescription: payment.error_description,
    });
  });

export const refreshPartnerPaymentStatus = createServerFn({ method: "POST" })
  .validator(
    z.object({
      submissionId: z.string().uuid(),
      paymentAttemptId: z.string().uuid(),
    }),
  )
  .handler(async ({ data }): Promise<PartnerPaymentVerificationResult> => {
    const sql = getDb();
    const rows = (await sql`
      SELECT attempts.id, attempts.submission_id, attempts.razorpay_order_id,
             attempts.amount_minor, attempts.currency, attempts.status,
             submissions.receipt_number
      FROM partnership_payment_attempts AS attempts
      INNER JOIN partnership_submissions AS submissions ON submissions.id = attempts.submission_id
      WHERE attempts.id = ${data.paymentAttemptId}
        AND attempts.submission_id = ${data.submissionId}
      LIMIT 1
    `) as unknown as DatabaseRow[];
    const attempt = rows[0];
    if (!attempt?.razorpay_order_id) throw new Error("PARTNER_PAYMENT_ATTEMPT_NOT_FOUND");

    const { fetchRazorpayOrderPayments } = await import("@/lib/razorpay.server");
    const payments = await fetchRazorpayOrderPayments(attempt.razorpay_order_id as string);
    for (const payment of payments) {
      if (
        payment.amount !== Number(attempt.amount_minor) ||
        payment.currency !== attempt.currency
      ) {
        continue;
      }
      const status =
        payment.status === "captured"
          ? "captured"
          : payment.status === "authorized"
            ? "authorized"
            : payment.status === "failed"
              ? "failed"
              : null;
      if (!status) continue;
      await applyPartnerPaymentState({
        attemptId: data.paymentAttemptId,
        status,
        paymentId: payment.id,
        orderId: payment.order_id ?? undefined,
        payment: payment as unknown as Record<string, unknown>,
        failureCode: payment.error_code,
        failureDescription: payment.error_description,
      });
    }

    const refreshed = (await sql`
      SELECT attempts.id, attempts.submission_id, attempts.status, submissions.receipt_number
      FROM partnership_payment_attempts AS attempts
      INNER JOIN partnership_submissions AS submissions ON submissions.id = attempts.submission_id
      WHERE attempts.id = ${data.paymentAttemptId}
      LIMIT 1
    `) as unknown as DatabaseRow[];
    const row = refreshed[0];
    return {
      submissionId: row.submission_id as string,
      paymentAttemptId: row.id as string,
      status: row.status as PartnerPaymentVerificationResult["status"],
      receiptNumber: (row.receipt_number as string | null) ?? null,
    };
  });

export async function processPartnerPaymentEvent(input: {
  eventType: string;
  payment?: Record<string, unknown>;
  refund?: Record<string, unknown>;
}) {
  const sql = getDb();
  const payment = input.payment ?? {};
  const refund = input.refund ?? {};
  const paymentId =
    typeof payment.id === "string"
      ? payment.id
      : typeof refund.payment_id === "string"
        ? refund.payment_id
        : undefined;
  const orderId = typeof payment.order_id === "string" ? payment.order_id : undefined;
  if (!paymentId && !orderId) return null;

  const rows = (await sql`
    SELECT id, amount_minor, currency
    FROM partnership_payment_attempts
    WHERE razorpay_order_id = ${orderId ?? null}
       OR razorpay_payment_id = ${paymentId ?? null}
    ORDER BY created_at DESC
    LIMIT 1
  `) as unknown as DatabaseRow[];
  const attempt = rows[0];
  if (!attempt) return null;

  if (!input.eventType.startsWith("refund.")) {
    if (
      Number(payment.amount ?? 0) !== Number(attempt.amount_minor) ||
      String(payment.currency ?? "") !== attempt.currency
    ) {
      throw new Error("WEBHOOK_PAYMENT_DETAILS_MISMATCH");
    }
  }

  if (input.eventType === "payment.failed") {
    return applyPartnerPaymentState({
      attemptId: attempt.id as string,
      status: "failed",
      paymentId,
      orderId,
      payment,
      failureCode: (payment.error_code as string | null | undefined) ?? null,
      failureDescription: (payment.error_description as string | null | undefined) ?? null,
    });
  }
  if (input.eventType === "payment.authorized") {
    return applyPartnerPaymentState({
      attemptId: attempt.id as string,
      status: "authorized",
      paymentId,
      orderId,
      payment,
    });
  }
  if (input.eventType === "payment.captured" || input.eventType === "order.paid") {
    return applyPartnerPaymentState({
      attemptId: attempt.id as string,
      status: "captured",
      paymentId,
      orderId,
      payment,
    });
  }
  if (input.eventType === "refund.created") {
    const refundAmount = Number(refund.amount ?? 0);
    if (
      refund.payment_id !== paymentId ||
      refundAmount <= 0 ||
      refundAmount > Number(attempt.amount_minor) ||
      (refund.currency && refund.currency !== attempt.currency)
    ) {
      throw new Error("WEBHOOK_REFUND_DETAILS_MISMATCH");
    }
    return applyPartnerPaymentState({
      attemptId: attempt.id as string,
      status: "refund_pending",
      paymentId,
      refundId: (refund.id as string | null | undefined) ?? null,
      payment: refund,
    });
  }
  if (input.eventType === "refund.processed") {
    const refundAmount = Number(refund.amount ?? 0);
    if (
      refund.payment_id !== paymentId ||
      refundAmount <= 0 ||
      refundAmount > Number(attempt.amount_minor) ||
      (refund.currency && refund.currency !== attempt.currency)
    ) {
      throw new Error("WEBHOOK_REFUND_DETAILS_MISMATCH");
    }
    const fullyRefunded =
      Number(payment.amount_refunded ?? 0) >= Number(attempt.amount_minor) ||
      refundAmount >= Number(attempt.amount_minor);
    return applyPartnerPaymentState({
      attemptId: attempt.id as string,
      status: fullyRefunded ? "refunded" : "refund_pending",
      paymentId,
      refundId: (refund.id as string | null | undefined) ?? null,
      payment: refund,
    });
  }
  if (input.eventType === "refund.failed") {
    if (refund.payment_id !== paymentId) throw new Error("WEBHOOK_REFUND_DETAILS_MISMATCH");
    return applyPartnerPaymentState({
      attemptId: attempt.id as string,
      status: "refund_failed",
      paymentId,
      refundId: (refund.id as string | null | undefined) ?? null,
      payment: refund,
      failureCode: "REFUND_FAILED",
      failureDescription: (refund.failure_reason as string | null | undefined) ?? null,
    });
  }
  if (
    input.eventType === "payment.dispute.created" ||
    input.eventType === "payment.dispute.action_required" ||
    input.eventType === "payment.dispute.under_review"
  ) {
    return applyPartnerPaymentState({
      attemptId: attempt.id as string,
      status: "disputed",
      paymentId,
      orderId,
      payment,
    });
  }
  if (input.eventType === "payment.dispute.won") {
    const resolvedStatus =
      payment.status === "captured"
        ? "captured"
        : payment.status === "refunded"
          ? "refunded"
          : "disputed";
    return applyPartnerPaymentState({
      attemptId: attempt.id as string,
      status: resolvedStatus,
      paymentId,
      orderId,
      payment,
      resolveDispute: resolvedStatus !== "disputed",
    });
  }
  if (input.eventType === "payment.dispute.lost" || input.eventType === "payment.dispute.closed") {
    return applyPartnerPaymentState({
      attemptId: attempt.id as string,
      status: "disputed",
      paymentId,
      orderId,
      payment,
    });
  }
  return null;
}
