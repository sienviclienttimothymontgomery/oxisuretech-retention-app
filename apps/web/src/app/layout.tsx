import type { Metadata } from "next";
import { Inter } from "next/font/google";
import GoogleAnalytics from "@/components/google-analytics";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "OxiSureTech Solutions — Oxygen Tubing Lifecycle Manager",
  description:
    "Never miss an oxygen tubing replacement. Track your supply schedule, get timely reminders, and reorder with one tap.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${inter.variable} h-full`}>
      <body className="min-h-full flex flex-col">
        <GoogleAnalytics
          measurementId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}
          secondaryMeasurementId={process.env.NEXT_PUBLIC_GA_SECONDARY_MEASUREMENT_ID}
        />
        {children}
      </body>
    </html>
  );
}
