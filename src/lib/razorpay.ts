// Razorpay Payment Links API integration

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID!;
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET!;

const authHeader = "Basic " + Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString("base64");

interface CreatePaymentLinkOptions {
  amount: number;       // in paise (INR × 100)
  currency?: string;
  description: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  attendeeId: string;
  eventSlug: string;
  expireBy?: number;    // unix timestamp
}

export async function createPaymentLink(opts: CreatePaymentLinkOptions) {
  const body = {
    amount: Math.round(opts.amount * 100), // convert to paise
    currency: opts.currency ?? "INR",
    accept_partial: false,
    description: opts.description,
    customer: {
      name: opts.customerName,
      email: opts.customerEmail,
      contact: opts.customerPhone,
    },
    notify: {
      sms: !!opts.customerPhone,
      email: true,
    },
    reminder_enable: true,
    notes: {
      attendee_id: opts.attendeeId,
      event_slug: opts.eventSlug,
    },
    callback_url: `${process.env.NEXT_PUBLIC_APP_URL}/api/payments/webhook`,
    callback_method: "get",
    expire_by: opts.expireBy ?? Math.floor(Date.now() / 1000) + 86400, // 24h default
    upi_link: true,
  };

  const res = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: authHeader,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error?.description ?? "Failed to create payment link");
  }

  return res.json();
}

export async function fetchPaymentLink(linkId: string) {
  const res = await fetch(`https://api.razorpay.com/v1/payment_links/${linkId}`, {
    headers: { Authorization: authHeader },
  });

  if (!res.ok) throw new Error("Failed to fetch payment link");
  return res.json();
}

export async function verifyWebhookSignature(body: string, signature: string): Promise<boolean> {
  const crypto = await import("crypto");
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET!;
  const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");
  return expected === signature;
}

export function formatRazorpayAmount(paise: number): number {
  return paise / 100;
}
