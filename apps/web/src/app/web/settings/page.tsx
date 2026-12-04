import React from "react";
import Image from "next/image";
import Link from "next/link";
import { updateWebSettings } from "@/app/actions";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { ArrowLeft, PackageCheck, Check, ChevronRight } from "lucide-react";
import UserMenu from "@/components/user-menu";
import DeleteAccountButton from "@/components/delete-account-button";
import AccountSecurityPanel from "@/components/account-security-panel";
import {
  PRODUCT_CATALOG,
  getDisplayName,
  getProductByIdOrSku,
  type TrackedProductRow,
} from "@/utils/tracker";

export default async function WebSettings({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const resolvedParams = await searchParams;
  const errorMsg = resolvedParams.error;
  const successMsg = resolvedParams.success;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return redirect("/web/start");

  const [profileRes, trackedRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("tracked_products")
      .select("*")
      .eq("user_id", user.id)
      .is("managed_person_id", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const profile = profileRes.data;
  const latestTracked = trackedRes.data as TrackedProductRow | null;
  const displayName = getDisplayName(
    user.email,
    profile?.full_name || (user.user_metadata?.full_name as string)
  );
  const productInfo = getProductByIdOrSku(latestTracked?.product_id);
  const currentQty = Math.min(12, Math.max(1, latestTracked?.quantity ?? 1));

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* ── Navbar ── */}
      <nav className="bg-white border-b border-[#E2E8F0] sticky top-0 z-40">
        <div className="max-w-6xl mx-auto flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
          <Link
            href="/web/dashboard"
            className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
          >
            <Image
              src="/logo-icon.png"
              alt="OxiSureTech Solutions"
              width={32}
              height={32}
              className="h-8 w-8 object-contain"
            />
            <span className="text-base font-bold text-[#1B365D] tracking-tight hidden sm:inline">
              OxiSure<span className="text-[#0EA5E9]">Tech</span> Solutions
            </span>
          </Link>
          <UserMenu email={user.email || ""} displayName={displayName} isAdmin={false} />
        </div>
      </nav>

      {/* ── Content ── */}
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
        <div className="max-w-6xl mx-auto w-full">
          <div className="mb-8">
            <Link
              href="/web/dashboard"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#1B365D] transition-colors mb-3 min-h-[36px]"
            >
              <ArrowLeft size={16} />
              Back to Dashboard
            </Link>
            <h1 className="text-2xl font-bold text-[#0F172A] mb-1">Settings</h1>
            <p className="text-sm text-[#475569]">
              Manage your tracker configuration, account profile, and password.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"
            >
              <p className="font-semibold mb-0.5 text-red-800">Failed to update settings</p>
              <p className="text-red-700">{errorMsg}</p>
            </div>
          )}
          {successMsg && (
            <div
              role="status"
              className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2"
            >
              <PackageCheck size={18} className="text-emerald-600 shrink-0" />
              <p className="font-semibold text-emerald-800">
                Tracker settings saved to your account.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start w-full mb-6">
            {/* Left: Tracker Settings */}
            <div className="lg:col-span-3 space-y-6">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm">
                <h2 className="text-base font-bold text-[#0F172A] mb-5">
                  Tracker Configuration
                </h2>

                <div className="flex items-center gap-4 mb-6 pb-5 border-b border-[#F1F5F9]">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                    <PackageCheck size={22} className="text-[#0284C7]" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-[#0F172A]">{productInfo.name}</p>
                    <p className="text-xs text-[#64748B]">
                      SKU: {productInfo.sku} · {productInfo.replacementIntervalDays}-day
                      replacement interval
                    </p>
                  </div>
                </div>

                <form action={updateWebSettings} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="settings-role"
                        className="block text-sm font-semibold text-[#0F172A] mb-2"
                      >
                        Account role
                      </label>
                      <div className="relative">
                        <select
                          id="settings-role"
                          name="user_type"
                          defaultValue={
                            profile?.user_type === "caregiver" ? "caregiver" : "individual"
                          }
                          className="w-full appearance-none bg-[#F8FAFC] border border-[#CBD5E1] p-3.5 pr-10 rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 font-medium text-sm"
                        >
                          <option value="individual">Just for me (Individual)</option>
                          <option value="caregiver">Caregiver (Manage others)</option>
                        </select>
                        <ChevronRight
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] rotate-90 pointer-events-none"
                          size={16}
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="settings-qty"
                        className="block text-sm font-semibold text-[#0F172A] mb-2"
                      >
                        Packs on hand / per reorder
                      </label>
                      <div className="relative">
                        <select
                          id="settings-qty"
                          name="quantity"
                          defaultValue={String(currentQty)}
                          className="w-full appearance-none bg-[#F8FAFC] border border-[#CBD5E1] p-3.5 pr-10 rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 font-medium text-sm"
                        >
                          {[1, 2, 3, 4, 6, 8, 10, 12].map((n) => (
                            <option key={n} value={n}>
                              {n} {n === 1 ? "Pack" : "Packs"} ({n * 90} days)
                            </option>
                          ))}
                        </select>
                        <ChevronRight
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] rotate-90 pointer-events-none"
                          size={16}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="settings-product"
                      className="block text-sm font-semibold text-[#0F172A] mb-2"
                    >
                      Tracked product
                    </label>
                    <div className="relative">
                      <select
                        id="settings-product"
                        name="product_sku"
                        defaultValue={productInfo.id}
                        className="w-full appearance-none bg-[#F8FAFC] border border-[#CBD5E1] p-3.5 pr-10 rounded-xl text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 font-medium text-sm"
                      >
                        {PRODUCT_CATALOG.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <ChevronRight
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] rotate-90 pointer-events-none"
                        size={16}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-3 bg-[#1B365D] text-white font-semibold text-sm rounded-xl hover:bg-[#2A4A7F] transition-all shadow-sm cursor-pointer min-h-[44px]"
                  >
                    <Check size={16} />
                    Save Tracker Settings
                  </button>
                </form>
              </div>
            </div>

            {/* Right: Account Info */}
            <div className="lg:col-span-2 space-y-5">
              <AccountSecurityPanel
                initialDisplayName={displayName}
                email={user.email || ""}
              />
            </div>
          </div>

          <DeleteAccountButton email={user.email || ""} />
        </div>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 px-4 sm:px-6 lg:px-8 py-4 text-xs text-[#64748B]">
          <p className="text-xs text-[#64748B]">© 2026 OxiSureTech Solutions</p>
          <div className="flex gap-5">
            <a
              href="https://oxisuretechsolutions.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#1B365D] transition-colors"
            >
              Website
            </a>
            <a
              href="mailto:support@oxisuretechsolutions.com"
              className="hover:text-[#1B365D] transition-colors"
            >
              Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
