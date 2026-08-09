import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Inter } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Lantern — Light up your next event", template: "%s | Lantern" },
  description:
    "Run workshops, meetups, and online events with UPI payments, waitlists, QR tickets, and AI-powered tools. Built for India.",
  keywords: ["event management", "UPI payments", "workshops", "meetup", "India", "Razorpay"],
  authors: [{ name: "Lantern" }],
  creator: "Lantern",
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://uselantern.in",
    title: "Lantern — Light up your next event",
    description: "The event platform built for Indian creators and communities.",
    siteName: "Lantern",
  },
  twitter: {
    card: "summary_large_image",
    title: "Lantern — Light up your next event",
    description: "The event platform built for Indian creators and communities.",
  },
  manifest: "/manifest.json",
  icons: {
    icon: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#08080F",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${inter.variable}`}>
      <body className="font-body bg-void-900 text-white antialiased">{children}</body>
    </html>
  );
}
