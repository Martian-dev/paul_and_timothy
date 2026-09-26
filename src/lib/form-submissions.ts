import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getDb } from "@/db/client";
import { syncGoogleSheetsEntityBestEffort } from "@/lib/google-sheets-sync";

const optionalEmail = z
  .string()
  .trim()
  .max(320)
  .transform((value) => value || null)
  .refine((value) => value === null || z.string().email().safeParse(value).success, {
    message: "Enter a valid email address",
  });

const contactEnquirySchema = z.object({
  submissionId: z.string().uuid(),
  firstName: z.string().trim().min(1, "Enter your first name").max(100),
  lastName: z.string().trim().min(1, "Enter your last name").max(100),
  mobile: z.string().trim().min(5, "Enter a valid mobile number").max(40),
  email: optionalEmail,
  country: z.enum(["in", "uk", "us", "ng", "ke", "other"]),
  city: z.string().trim().min(1, "Enter your city").max(120),
  enquiryType: z.enum(["course", "mentorship", "assessment", "partnership", "general"]),
  message: z.string().trim().max(4000).default(""),
});

const partnershipSubmissionSchema = z
  .object({
    submissionId: z.string().uuid(),
    fullName: z.string().trim().min(2, "Enter your full name").max(200),
    email: z.string().trim().email("Enter a valid email address").max(320),
    phone: z.string().trim().min(5, "Enter a valid WhatsApp number").max(40),
    interest: z.enum(["Prayer network", "Host a training", "Give", "Something else"]),
    message: z.string().trim().max(4000).default(""),
    action: z.enum(["message", "pay"]),
    amountRupees: z.number().int().min(100).max(1_000_000).nullable(),
  })
  .superRefine((data, context) => {
    if (data.action === "pay" && data.amountRupees === null) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["amountRupees"],
        message: "Choose or enter an amount",
      });
    }
    if (data.action === "message" && data.amountRupees !== null) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["amountRupees"],
        message: "Message-only submissions cannot include a payment amount",
      });
    }
  });

export const submitContactEnquiry = createServerFn({ method: "POST" })
  .validator(contactEnquirySchema)
  .handler(async ({ data }) => {
    const sql = getDb();
    await sql`
      INSERT INTO contact_enquiries (
        id, first_name, last_name, mobile, email, country, city, enquiry_type, message
      )
      VALUES (
        ${data.submissionId}, ${data.firstName}, ${data.lastName}, ${data.mobile},
        ${data.email}, ${data.country}, ${data.city}, ${data.enquiryType}, ${data.message}
      )
      ON CONFLICT (id) DO NOTHING
    `;
    await syncGoogleSheetsEntityBestEffort("contact_enquiry", data.submissionId);
    return { submissionId: data.submissionId };
  });

export const submitPartnership = createServerFn({ method: "POST" })
  .validator(partnershipSubmissionSchema)
  .handler(async ({ data }) => {
    const sql = getDb();
    const wantsToGive = data.action === "pay";
    const amountMinor = data.amountRupees === null ? null : data.amountRupees * 100;
    await sql`
      INSERT INTO partnership_submissions (
        id, full_name, email, phone, interest, message, wants_to_give,
        intended_amount_minor, payment_status
      )
      VALUES (
        ${data.submissionId}, ${data.fullName}, ${data.email}, ${data.phone}, ${data.interest},
        ${data.message}, ${wantsToGive}, ${amountMinor}, ${wantsToGive ? "pending" : "none"}
      )
      ON CONFLICT (id) DO NOTHING
    `;
    await syncGoogleSheetsEntityBestEffort("partnership_submission", data.submissionId);
    return {
      submissionId: data.submissionId,
      paymentRequired: wantsToGive,
      amountMinor,
      currency: "INR" as const,
    };
  });
