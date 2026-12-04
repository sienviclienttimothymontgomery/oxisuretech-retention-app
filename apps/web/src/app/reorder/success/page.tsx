import React from "react";
import Image from "next/image";
import Link from "next/link";
import { RotateCcw, LayoutDashboard, CheckCircle, Package, Calendar } from "lucide-react";

export default async function ReorderSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ qty?: string; days?: string }>;
}) {
  const resolved = await searchParams;
  const qty = Math.min(12, Math.max(1, parseInt(resolved.qty || "1", 10) || 1));
  const intervalDays = Math.max(30, parseInt(resolved.days || "90", 10) || 90);

  const nextSwap = new Date();
  nextSwap.setDate(nextSwap.getDate() + intervalDays);
  const nextSwapStr = nextSwap.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F0F4F8] via-[#E8F0FE] to-[#F0F4F8] flex items-center justify-center">
      <div className="w-full max-w-xl mx-auto px-6 py-12">
        <header className="flex items-center justify-center mb-8">
          <Image
            src="/logo.png"
            alt="OxiSureTech Solutions"
            width={200}
            height={60}
            priority
            className="h-12 w-auto mix-blend-multiply"
          />
        </header>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-lg p-8 text-center">
          <div className="w-20 h-20 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-5 animate-fade-up">
            <CheckCircle size={44} className="text-emerald-600" />
          </div>

          <h1 className="text-2xl font-extrabold text-[#0F172A] mb-2">
            Order Saved &amp; Tracker Reset
          </h1>
          <p className="text-sm text-[#475569] mb-6">
            Your order has been added to <strong>My Orders</strong> and your replacement
            countdown has been saved to your account.
          </p>

          <div className="bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] p-5 text-left mb-6">
            <div className="flex items-center gap-2 mb-4">
              <RotateCcw size={16} className="text-[#1B365D]" />
              <span className="font-semibold text-sm text-[#0F172A]">Cycle Reset</span>
            </div>
            <div className="space-y-3">
              {[
                { icon: Calendar, label: "Next replacement date", value: nextSwapStr },
                {
                  icon: Package,
                  label: "Supply updated to",
                  value: `${qty} ${qty === 1 ? "pack" : "packs"} (${qty * intervalDays} days)`,
                },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <Icon size={15} className="text-[#64748B]" />
                    <span className="text-sm text-[#475569]">{label}</span>
                  </div>
                  <span className="text-sm font-semibold text-[#0F172A]">{value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <Link
              href="/web/dashboard"
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-[#1B365D] hover:bg-[#2A4A7F] text-white font-semibold text-base shadow-md transition-all min-h-[56px]"
            >
              <LayoutDashboard size={18} />
              Go to Dashboard
            </Link>
            <p className="text-xs text-[#64748B]">
              We&apos;ll remind you when it&apos;s time for your next replacement.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
