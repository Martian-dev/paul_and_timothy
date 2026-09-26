import { useRef, useState } from "react";
import { submitPartnership } from "@/lib/form-submissions";
import {
  createPartnerPaymentOrder,
  refreshPartnerPaymentStatus,
  verifyPartnerPayment,
  type PartnerPaymentOrderResult,
} from "@/lib/partnership-payments";

export type PartnershipInterest = "Prayer network" | "Host a training" | "Give" | "Something else";

async function loadRazorpayCheckout() {
  type RazorpayInstance = {
    open: () => void;
    on: (event: string, callback: (payload: unknown) => void) => void;
  };
  type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;
  const razorpayWindow = window as typeof window & { Razorpay?: RazorpayConstructor };
  if (razorpayWindow.Razorpay) return razorpayWindow.Razorpay;

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("CHECKOUT_SCRIPT_FAILED")), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("CHECKOUT_SCRIPT_FAILED"));
    document.head.appendChild(script);
  });
  if (!razorpayWindow.Razorpay) throw new Error("CHECKOUT_SCRIPT_FAILED");
  return razorpayWindow.Razorpay;
}

export function usePartnerForm() {
  const formRef = useRef<HTMLDivElement>(null);
  const partnerFormRef = useRef<HTMLFormElement>(null);
  const [interest, setInterest] = useState<PartnershipInterest>("Prayer network");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [amountRupees, setAmountRupees] = useState("1000");
  const [submitting, setSubmitting] = useState<"message" | "pay" | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [savedPaymentSubmissionId, setSavedPaymentSubmissionId] = useState("");
  const [paymentOrder, setPaymentOrder] = useState<PartnerPaymentOrderResult | null>(null);
  const paymentCallbackInFlight = useRef(false);

  const scrollToForm = (selectedInterest: PartnershipInterest) => {
    setInterest(selectedInterest);
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const openPayment = async (submissionId: string) => {
    const order =
      paymentOrder ??
      (await createPartnerPaymentOrder({
        data: { submissionId, clientIdempotencyKey: crypto.randomUUID() },
      }));
    if (order.alreadyPaid) {
      setSuccessMessage("Thank you. Your contribution has already been received.");
      setSubmitting(null);
      return;
    }
    setPaymentOrder(order);
    const Razorpay = await loadRazorpayCheckout();
    const checkout = new Razorpay({
      key: order.keyId,
      amount: order.amountMinor,
      currency: order.currency,
      name: "Paul & Timothy Training Centre",
      description: "Partnership contribution",
      order_id: order.orderId,
      prefill: { name: fullName, email, contact: phone },
      notes: { partnership_submission_id: order.submissionId },
      theme: { color: "#0f766e" },
      modal: {
        confirm_close: true,
        ondismiss: () => {
          if (paymentCallbackInFlight.current) return;
          void refreshPartnerPaymentStatus({
            data: {
              submissionId: order.submissionId,
              paymentAttemptId: order.paymentAttemptId,
            },
          })
            .then((result) => {
              if (result.status === "captured") {
                setSuccessMessage(
                  `Thank you. Your contribution was received${result.receiptNumber ? ` — reference ${result.receiptNumber}` : ""}.`,
                );
              } else {
                setSubmitError(
                  "Your details were saved, but payment was not completed. You can retry safely.",
                );
              }
            })
            .catch(() => {
              setSubmitError(
                "Your details were saved. Payment confirmation is still pending; you can retry safely.",
              );
            })
            .finally(() => setSubmitting(null));
        },
      },
      handler: async (response: {
        razorpay_payment_id: string;
        razorpay_order_id: string;
        razorpay_signature: string;
      }) => {
        paymentCallbackInFlight.current = true;
        try {
          const result = await verifyPartnerPayment({
            data: {
              paymentAttemptId: order.paymentAttemptId,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpayOrderId: response.razorpay_order_id,
              razorpaySignature: response.razorpay_signature,
            },
          });
          if (result.status === "captured") {
            setSubmitError(null);
            setSuccessMessage(
              `Thank you. Your message and contribution were received${result.receiptNumber ? ` — reference ${result.receiptNumber}` : ""}.`,
            );
          } else {
            setSubmitError("Your payment is being confirmed. Please do not pay again yet.");
          }
        } catch {
          setSubmitError(
            "We are still confirming your payment. Please contact us before paying again.",
          );
        } finally {
          paymentCallbackInFlight.current = false;
          setSubmitting(null);
        }
      },
    });
    checkout.on("payment.failed", () => {
      setSubmitError("That payment attempt failed. You can retry safely in Razorpay Checkout.");
    });
    checkout.open();
  };

  const handleSubmit = async (action: "message" | "pay") => {
    if (submitting || !partnerFormRef.current?.reportValidity()) return;
    const parsedAmount = Number(amountRupees);
    if (action === "pay" && (!Number.isInteger(parsedAmount) || parsedAmount < 100)) {
      setSubmitError("Enter a whole amount of at least ₹100.");
      return;
    }
    setSubmitting(action);
    setSubmitError(null);
    setSuccessMessage(null);
    try {
      const submissionId =
        action === "pay" && savedPaymentSubmissionId
          ? savedPaymentSubmissionId
          : crypto.randomUUID();
      if (!(action === "pay" && savedPaymentSubmissionId)) {
        await submitPartnership({
          data: {
            submissionId,
            fullName,
            email,
            phone,
            interest,
            message,
            action,
            amountRupees: action === "pay" ? parsedAmount : null,
          },
        });
      }
      if (action === "message") {
        setSuccessMessage(
          "Thank you. Your message was received, and our team will be in touch within 3 working days.",
        );
        setFullName("");
        setEmail("");
        setPhone("");
        setMessage("");
        setSubmitting(null);
        return;
      }
      setSavedPaymentSubmissionId(submissionId);
      await openPayment(submissionId);
    } catch (error) {
      const code = error instanceof Error ? error.message : "SUBMISSION_FAILED";
      setSubmitError(
        {
          PAYMENT_PROVIDER_AUTH_FAILED:
            "Payment is temporarily unavailable. Your details were saved; please contact us.",
          CHECKOUT_SCRIPT_FAILED:
            "The payment window could not load. Check your connection and try again.",
          PAYMENT_ATTEMPT_IN_PROGRESS:
            "A payment is already being prepared. Please wait and retry.",
          PAYMENT_STATUS_UNCONFIRMED:
            "A previous payment is still being checked. Please wait before trying again.",
          PAYMENT_ORDER_FAILED:
            "We couldn't start the payment. Your details were saved; please try again.",
          PAYMENT_ORDER_PERSIST_FAILED:
            "We couldn't safely save the payment order. Please wait before trying again.",
        }[code] ?? "We couldn't complete that request. Please check your details and try again.",
      );
      setSubmitting(null);
    }
  };

  return {
    formRef,
    partnerFormRef,
    interest,
    setInterest,
    fullName,
    setFullName,
    email,
    setEmail,
    phone,
    setPhone,
    message,
    setMessage,
    amountRupees,
    setAmountRupees,
    submitting,
    submitError,
    successMessage,
    savedPaymentSubmissionId,
    scrollToForm,
    handleSubmit,
  };
}
