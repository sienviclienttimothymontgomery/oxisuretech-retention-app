"use client";

import React, { useState, Suspense } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  PackageCheck,
  ArrowRight,
  Loader2,
  ShieldCheck,
  Search,
  Clock,
  Bell,
  Tag,
} from "lucide-react";
import Button from "@/components/ui/Button";
import { createClient } from "@/utils/supabase/client";
import { completeOrderVerification } from "@/app/actions";
import { SHOPIFY_CONFIG } from "@oxisuretech/core";

function ActivateContent() {
  const searchParams = useSearchParams();
  const initialOrderId = searchParams.get("orderId") || "";
  const initialVerified = searchParams.get("verified") === "1" && !!initialOrderId;

  const [orderId, setOrderId] = useState(initialOrderId);
  const [isVerified, setIsVerified] = useState(initialVerified);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderId.trim()) return;

    setIsLoading(true);
    setError(null);

    const { data, error: functionError } = await supabase.functions.invoke(
      "verify-order",
      {
        body: { orderId: orderId.trim() },
      }
    );

    setIsLoading(false);

    if (functionError || !data?.success) {
      setError(
        data?.error ||
          "We couldn't find an order matching that ID. Please check your confirmation email and try again."
      );
    } else {
      setIsVerified(true);
    }
  };

  if (!isVerified) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#F0F4F8] via-[#E8F0FE] to-[#F0F4F8] flex items-center justify-center">
        <div className="w-full max-w-5xl mx-auto px-6 py-12">
          <header className="flex items-center justify-center mb-10">
            <Image
              src="/logo.png"
              alt="OxiSure Tech"
              width={240}
              height={72}
              priority
              className="h-16 w-auto mix-blend-multiply"
            />
          </header>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div className="animate-fade-up">
              <div className="w-16 h-16 rounded-2xl bg-[var(--color-primary)]/10 flex items-center justify-center mb-5">
                <ShieldCheck size={32} className="text-[var(--color-primary)]" />
              </div>
              <h1 className="text-3xl font-extrabold text-[#0F172A] mb-3">
                Verify Your Purchase
              </h1>
              <p className="text-base text-[#475569] mb-8">
                Enter your Shopify Order ID to unlock your free replacement tracker and
                start managing your oxygen tubing schedule.
              </p>

              <div className="space-y-4">
                {[
                  { icon: Clock, text: "Personalized 30-day replacement countdown" },
                  { icon: Bell, text: "Timely reminders so you never run out" },
                  { icon: Tag, text: "Exclusive reorder savings up to 20% off" },
                ].map(({ icon: Icon, text }) => (
                  <div key={text} className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#0EA5E9]/10 flex items-center justify-center shrink-0">
                      <Icon size={16} className="text-[#0284C7]" />
                    </div>
                    <span className="text-sm font-medium text-[#475569]">{text}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-lg p-8 animate-fade-up">
              <form onSubmit={handleVerify} className="space-y-5">
                <div>
                  <label
                    htmlFor="shopify-order-id"
                    className="block text-sm font-semibold text-[#0F172A] mb-2"
                  >
                    Order ID
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-[#64748B]">
                      <Search size={18} />
                    </div>
                    <input
                      id="shopify-order-id"
                      type="text"
                      value={orderId}
                      onChange={(e) => setOrderId(e.target.value)}
                      placeholder="e.g. #1234 or OXI-1234"
                      className="w-full bg-[#F8FAFC] border border-[#CBD5E1] p-3.5 pl-11 rounded-xl text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/30 focus:border-[#0EA5E9] transition-all"
                      required
                    />
                  </div>
                  {error && (
                    <p role="alert" className="text-sm text-red-600 mt-2">
                      {error}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={isLoading || !orderId.trim()}
                  icon={
                    isLoading ? (
                      <Loader2 size={20} className="animate-spin" />
                    ) : (
                      <ArrowRight size={20} />
                    )
                  }
                >
                  {isLoading ? "Verifying..." : "Verify Order"}
                </Button>
              </form>

              <p className="text-center text-xs text-[#64748B] mt-5">
                You can find your Order ID in your confirmation email or Shopify order
                history.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F0F4F8] via-[#E8F0FE] to-[#F0F4F8] flex items-center justify-center">
      <div className="w-full max-w-xl mx-auto px-6 py-12">
        <header className="flex items-center justify-center mb-8">
          <Image
            src="/logo.png"
            alt="OxiSure Tech"
            width={200}
            height={60}
            className="h-12 w-auto"
          />
        </header>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-lg p-8 text-center animate-fade-up">
          <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-5">
            <PackageCheck size={32} className="text-emerald-600" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#0F172A] mb-2">
            Order Verified
          </h1>
          <p className="text-sm text-[#475569] mb-6">
            We found order <strong>{orderId}</strong>. Let&apos;s set up your replacement
            tracker.
          </p>

          <div className="bg-[#F8FAFC] rounded-xl p-4 flex items-center gap-4 text-left mb-6 border border-[#E2E8F0]">
            <div className="w-14 h-14 rounded-lg bg-white flex items-center justify-center overflow-hidden shrink-0 border border-[#E2E8F0]">
              <Image
                src="/product-tubing.png"
                alt="OxiSure Tech Oxygen Tubing"
                width={48}
                height={48}
                className="object-contain"
              />
            </div>
            <div>
              <p className="font-semibold text-sm text-[#0F172A]">
                {SHOPIFY_CONFIG.product.title}
              </p>
              <p className="text-xs text-[#475569]">50 ft Non-Kinking High-Flow Hose</p>
              <p className="text-xs text-[#64748B] mt-0.5">
                Recommended replacement: every 30 days
              </p>
            </div>
          </div>

          <form action={completeOrderVerification}>
            <input type="hidden" name="orderId" value={orderId} />
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              icon={<ArrowRight size={20} />}
            >
              Set Up My Tracker
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function ActivatePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F0F4F8]" />}>
      <ActivateContent />
    </Suspense>
  );
}
