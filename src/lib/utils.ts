import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNow } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency = "INR"): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatEventDate(dateStr: string): string {
  return format(new Date(dateStr), "EEE, dd MMM yyyy");
}

export function formatEventTime(dateStr: string): string {
  return format(new Date(dateStr), "h:mm a");
}

export function formatEventDateTime(dateStr: string): string {
  return format(new Date(dateStr), "EEE, dd MMM yyyy · h:mm a");
}

export function formatRelative(dateStr: string): string {
  return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
}

export function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 60);
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function truncate(str: string, len: number): string {
  return str.length > len ? str.slice(0, len) + "…" : str;
}

export function getEventTypeLabel(type: string): string {
  return { offline: "In Person", online: "Online", hybrid: "Hybrid" }[type] ?? type;
}

export function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    waitlisted: "bg-amber-500/20 text-amber-400 border border-amber-500/30",
    approved: "bg-blue-500/20 text-blue-400 border border-blue-500/30",
    rejected: "bg-red-500/20 text-red-400 border border-red-500/30",
    registered: "bg-green-500/20 text-green-400 border border-green-500/30",
    checked_in: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30",
    cancelled: "bg-zinc-500/20 text-zinc-400 border border-zinc-500/30",
    draft: "bg-zinc-500/20 text-zinc-400 border border-zinc-500/30",
    published: "bg-green-500/20 text-green-400 border border-green-500/30",
    completed: "bg-blue-500/20 text-blue-400 border border-blue-500/30",
    pending: "bg-amber-500/20 text-amber-400 border border-amber-500/30",
    paid: "bg-green-500/20 text-green-400 border border-green-500/30",
    failed: "bg-red-500/20 text-red-400 border border-red-500/30",
    refunded: "bg-zinc-500/20 text-zinc-400 border border-zinc-500/30",
  };
  return map[status] ?? "bg-zinc-500/20 text-zinc-400";
}

export function planFeatures(plan: string) {
  const features = {
    lite: {
      maxEvents: 1,
      maxAttendees: 25,
      ai: false,
      priority: false,
      customBranding: false,
    },
    pro: {
      maxEvents: Infinity,
      maxAttendees: 100,
      ai: false,
      priority: false,
      customBranding: false,
    },
    quantum: {
      maxEvents: Infinity,
      maxAttendees: Infinity,
      ai: true,
      priority: false,
      customBranding: false,
    },
    apex: {
      maxEvents: Infinity,
      maxAttendees: Infinity,
      ai: true,
      priority: true,
      customBranding: true,
    },
  };
  return features[plan as keyof typeof features] ?? features.lite;
}

export function absoluteUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}${path}`;
}

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const crypto = require("crypto");
  const hmac = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!);
  hmac.update(orderId + "|" + paymentId);
  const digest = hmac.digest("hex");
  return digest === signature;
}

export function hashIp(ip: string): string {
  const crypto = require("crypto");
  return crypto.createHash("sha256").update(ip + process.env.IP_HASH_SALT).digest("hex").slice(0, 16);
}
