import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { registerHooks } from "node:module";
import { neonConfig } from "@neondatabase/serverless";

// Resolve the website's Vite aliases when running the actual route under Node 24.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) {
      specifier = new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href;
    }
    return next(specifier, context);
  },
});
process.env.DATABASE_URL = "postgresql://fixture:fixture@fixture.invalid/fixture";
process.env.RAZORPAY_WEBHOOK_SECRET = "webhook-fixture";
const { Route } = await import("../src/routes/api/razorpay/webhook.ts");

function result(row = {}) {
  return {
    fields: Object.keys(row).map((name) => ({ name, dataTypeID: 25 })),
    rows: Object.keys(row).length ? [Object.values(row)] : [],
  };
}

// Simulate Neon and Razorpay over HTTP. Run signature verification and both
// registration and partnership payment handlers for each signed delivery.
let previousStatus;
let localTable;
let paymentWrites = 0;
neonConfig.fetchFunction = async (_, init) => {
  const { query, queries } = JSON.parse(init.body);
  if (queries) {
    paymentWrites++;
    return Response.json({ results: queries.map(() => result()) });
  }
  if (query.includes("INSERT INTO razorpay_webhook_events")) {
    return Response.json(result(previousStatus ? {} : { id: "event" }));
  }
  if (query.includes("SELECT status FROM razorpay_webhook_events")) {
    return Response.json(result({ status: previousStatus }));
  }
  if (localTable && query.includes(`FROM ${localTable}`)) {
    return Response.json(
      result({
        id: "local",
        amount_minor: "100000",
        currency: "INR",
        status: "captured",
        submission_id: "partner",
      }),
    );
  }
  return Response.json(result());
};

async function deliver(event, payload, secret = process.env.RAZORPAY_WEBHOOK_SECRET) {
  const body = JSON.stringify({ event, payload, created_at: Math.floor(Date.now() / 1000) });
  const request = new Request("https://fixture.invalid/api/razorpay/webhook", {
    method: "POST",
    headers: {
      "x-razorpay-signature": createHmac("sha256", secret).update(body).digest("hex"),
      "x-razorpay-event-id": crypto.randomUUID(),
    },
    body,
  });
  return Route.options.server.handlers.POST({ request });
}

const payment = { id: "pay_fixture", order_id: "order_fixture", amount: 100000, currency: "INR" };
const course = { payment: { entity: { ...payment, notes: { app: "pttc_lms" } } } };
process.env.RAZORPAY_KEY_ID = "rzp_test_fixture";
process.env.RAZORPAY_KEY_SECRET = "fixture";
const lookups = [];
globalThis.fetch = async (url, init) => {
  assert.equal(init.method ?? "GET", "GET");
  lookups.push(url);
  if (url === "https://api.razorpay.com/v1/payments/pay_fixture") return Response.json(payment);
  if (url === "https://api.razorpay.com/v1/orders/order_fixture") {
    return Response.json({ id: payment.order_id, receipt: "lms_ord_fixture" });
  }
  if (url === "https://api.razorpay.com/v1/orders/order_site") {
    return Response.json({ id: "order_site", receipt: "PTTC-site" });
  }
  return new Response(null, { status: 503 });
};

for (const event of ["payment.authorized", "payment.captured", "payment.failed"]) {
  const response = await deliver(event, course);
  assert.equal(response.status, 200, event);
  assert.deepEqual(await response.json(), { received: true, ignored: true });
}

for (const marker of [{ receipt: "lms_ord_fixture" }, { notes: { app: "pttc_lms" } }]) {
  const response = await deliver("order.paid", {
    payment: { entity: payment },
    order: { entity: { id: payment.order_id, ...marker } },
  });
  assert.equal(response.status, 200, "LMS marker only on the order");
  assert.deepEqual(await response.json(), { received: true, ignored: true });
}

const refund = { refund: { entity: { payment_id: payment.id, amount: payment.amount } } };
const refunded = await deliver("refund.processed", refund);
assert.equal(refunded.status, 200, "resolve a refund without embedded payment or order");
assert.deepEqual(await refunded.json(), { received: true, ignored: true });
assert.deepEqual(lookups, [
  "https://api.razorpay.com/v1/payments/pay_fixture",
  "https://api.razorpay.com/v1/orders/order_fixture",
]);

const untagged = await deliver("payment.captured", { payment: { entity: payment } });
assert.equal(untagged.status, 200, "identify untagged LMS payments by provider receipt");
assert.equal(paymentWrites, 0);

lookups.length = 0;
assert.equal((await deliver("payment.captured", course, "wrong-secret")).status, 400);
previousStatus = "ignored";
assert.deepEqual(await (await deliver("payment.captured", course)).json(), {
  received: true,
  duplicate: true,
});
previousStatus = "failed";
assert.deepEqual(await (await deliver("payment.captured", course)).json(), {
  received: true,
  ignored: true,
});
previousStatus = undefined;
assert.equal(paymentWrites, 0);

for (const table of ["event_payment_attempts", "partnership_payment_attempts"]) {
  localTable = table;
  const captured = await deliver("payment.captured", course);
  assert.deepEqual(await captured.json(), { received: true }, table);
  const mismatch = { payment: { entity: { ...course.payment.entity, amount: 1 } } };
  assert.equal((await deliver("payment.captured", mismatch)).status, 500, table);
}
localTable = undefined;
assert.equal(paymentWrites, 2);
assert.deepEqual(lookups, [], "no provider reads for local payments, duplicates or tagged events");

const orphan = { payment: { entity: { ...payment, order_id: "order_site" } } };
assert.equal((await deliver("payment.captured", orphan)).status, 500, "unmatched website order");
const unknown = { payment: { entity: { ...payment, order_id: "order_unknown" } } };
assert.equal((await deliver("payment.failed", unknown)).status, 500, "provider unavailable");
assert.equal(
  (
    await deliver("order.paid", {
      ...course,
      order: { entity: { id: payment.order_id, receipt: "PTTC-event" } },
    })
  ).status,
  500,
  "website receipt takes priority over payment notes",
);
assert.equal(
  (
    await deliver("order.paid", {
      ...course,
      order: { entity: { id: "order_other", receipt: "lms_other" } },
    })
  ).status,
  500,
  "conflicting order IDs",
);
console.log("Shared Razorpay webhook checks passed");
