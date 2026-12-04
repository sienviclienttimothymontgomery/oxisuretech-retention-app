import React from "react";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import {
  ShoppingCart,
  ChevronRight,
  Bell,
  Calendar,
  Package,
  AlertTriangle,
  CheckCircle2,
  Clock,
  History,
  Settings,
  Users,
  HeartHandshake,
  UserPlus,
  Trash2,
  Plus,
  RotateCcw,
  Heart,
  ExternalLink,
  Receipt,
} from "lucide-react";
import {
  addDependent,
  markDependentReplaced,
  deleteDependent,
  markSelfReplaced,
} from "@/app/actions";
import { buildCartUrl, getDiscountTier } from "@oxisuretech/core";
import UserMenu from "@/components/user-menu";
import CopySummaryButton from "@/components/copy-summary-button";
import MarkReplacedButton from "@/components/mark-replaced-button";
import {
  DEFAULT_INTERVAL_DAYS,
  PRODUCT_CATALOG,
  computeTrackedProductState,
  getDisplayName,
  getProductByIdOrSku,
  type ManagedPersonRow,
  type OrderRow,
  type TrackedProductRow,
} from "@/utils/tracker";

function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function formatShortDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getOrderItemSummary(order: OrderRow): string {
  if (Array.isArray(order.items) && order.items.length > 0) {
    const first = order.items[0] as Record<string, unknown>;
    if (typeof first?.product_name === "string") {
      return first.product_name;
    }
  }
  return "OxiSure Tech Oxygen Tubing";
}

function getOrderStatusBadge(order: OrderRow) {
  const status = (order.fulfillment_status === "fulfilled"
    ? "fulfilled"
    : order.status || "pending"
  ).toLowerCase();

  if (status === "fulfilled" || status === "delivered" || status === "paid" || status === "confirmed") {
    return {
      label: status.charAt(0).toUpperCase() + status.slice(1),
      cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }
  if (status === "cancelled" || status === "refunded") {
    return {
      label: status.charAt(0).toUpperCase() + status.slice(1),
      cls: "bg-red-50 text-red-700 border-red-200",
    };
  }
  return {
    label: "Pending Checkout",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
  };
}

export default async function WebDashboard({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; replaced?: string; error?: string }>;
}) {
  const resolvedParams = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirect("/web/start");
  }

  // Fetch profile, self tracked products, and orders in parallel
  const [profileRes, trackedRes, ordersRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("tracked_products")
      .select("*")
      .eq("user_id", user.id)
      .is("managed_person_id", null)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("orders")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  let profile = profileRes.data;
  if (!profile) {
    const { data: created } = await supabase
      .from("profiles")
      .upsert({
        id: user.id,
        email: user.email,
        full_name: (user.user_metadata?.full_name as string) || null,
        user_type: "individual",
      })
      .select("*")
      .single();
    profile = created;
  }

  const selfTrackedList = (trackedRes.data as TrackedProductRow[] | null) || [];
  const orders = (ordersRes.data as OrderRow[] | null) || [];
  const latestTracked = selfTrackedList[0] ?? null;

  // If the user has never set up any tubing tracker yet, send them to onboarding
  if (!latestTracked && profile?.user_type !== "caregiver") {
    return redirect("/web/onboarding");
  }

  const productInfo = getProductByIdOrSku(latestTracked?.product_id);
  const quantity = Math.max(1, latestTracked?.quantity ?? 1);
  const tracker = computeTrackedProductState(
    latestTracked,
    productInfo.replacementIntervalDays || DEFAULT_INTERVAL_DAYS
  );

  const supplyEndDate = new Date(tracker.startDate);
  supplyEndDate.setDate(supplyEndDate.getDate() + tracker.intervalDays * quantity);

  const reminderDate = new Date(tracker.nextReplacementDate);
  reminderDate.setDate(reminderDate.getDate() - 3);

  const displayName = getDisplayName(
    user.email,
    profile?.full_name || (user.user_metadata?.full_name as string)
  );
  const firstName = displayName.split(" ")[0];

  const ringColor =
    tracker.status.color === "emerald"
      ? "#10b981"
      : tracker.status.color === "amber"
      ? "#f59e0b"
      : "#ef4444";

  const badgeClass =
    tracker.status.color === "emerald"
      ? "bg-emerald-100 text-emerald-800"
      : tracker.status.color === "amber"
      ? "bg-amber-100 text-amber-800"
      : "bg-red-100 text-red-800";

  const supplyWarning = tracker.reorderDaysLeft <= 14;
  const reorderTier = getDiscountTier(tracker.reorderDaysLeft);
  const isCaregiver = profile?.user_type === "caregiver";
  const activeView =
    isCaregiver && resolvedParams.view === "caregiver" ? "caregiver" : "self";

  // ── Caregiver: Fetch managed_people + their latest tracked_products ──
  let managedPeople: ManagedPersonRow[] = [];
  const trackedByPerson = new Map<string, TrackedProductRow>();

  if (isCaregiver) {
    const [peopleRes, cgTrackedRes] = await Promise.all([
      supabase
        .from("managed_people")
        .select("*")
        .eq("caregiver_id", user.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("tracked_products")
        .select("*")
        .eq("user_id", user.id)
        .not("managed_person_id", "is", null)
        .order("created_at", { ascending: false }),
    ]);

    managedPeople = (peopleRes.data as ManagedPersonRow[] | null) || [];
    for (const row of (cgTrackedRes.data as TrackedProductRow[] | null) || []) {
      if (row.managed_person_id && !trackedByPerson.has(row.managed_person_id)) {
        trackedByPerson.set(row.managed_person_id, row);
      }
    }
  }

  function getPersonTracker(personId: string) {
    const tp = trackedByPerson.get(personId) || null;
    const prod = getProductByIdOrSku(tp?.product_id);
    const state = computeTrackedProductState(tp, prod.replacementIntervalDays);
    return { tracked: tp, product: prod, state };
  }

  const sortedPeople = [...managedPeople].sort(
    (a, b) =>
      getPersonTracker(a.id).state.daysLeft - getPersonTracker(b.id).state.daysLeft
  );
  const needsAttention = managedPeople.filter(
    (p) => getPersonTracker(p.id).state.daysLeft <= 14
  ).length;
  const urgentPeople = managedPeople.filter(
    (p) => getPersonTracker(p.id).state.daysLeft <= 3
  );
  const lowSupplyCount = managedPeople.filter(
    (p) => getPersonTracker(p.id).state.daysLeft <= 14
  ).length;

  const caregiverSummaryText =
    managedPeople.length > 0
      ? [
          "OxiSureTech Solutions Caregiver Summary",
          new Date().toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
          }),
          "",
          ...sortedPeople.map((p) => {
            const { state } = getPersonTracker(p.id);
            return `• ${p.name} — ${state.status.label} (${
              state.isOverdue
                ? `${state.daysOverdue}d overdue`
                : `${state.daysLeft} days left, next due ${formatDate(state.nextReplacementDate)}`
            })`;
          }),
          "",
          `Managing ${managedPeople.length} ${managedPeople.length === 1 ? "person" : "people"}`,
        ].join("\n")
      : "";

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

          <div className="flex items-center gap-3">
            <Link
              href="/reorder"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] text-xs sm:text-sm font-semibold text-[#0C5A8A] hover:bg-[#E0F2FE] transition-colors min-h-[40px]"
            >
              <ShoppingCart size={15} />
              <span>Reorder</span>
              <span className="hidden sm:inline text-emerald-700 font-bold">
                · {reorderTier.percent}% off
              </span>
            </Link>
            <UserMenu email={user.email || ""} displayName={displayName} isAdmin={false} />
          </div>
        </div>
      </nav>

      {/* ── Content ── */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
        {/* Feedback Banners */}
        {resolvedParams.replaced === "1" && (
          <div
            role="status"
            className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-3"
          >
            <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
            <div>
              <p className="font-bold text-emerald-900 text-sm">
                New tubing set saved to your account — countdown reset!
              </p>
              <p className="text-xs text-emerald-700">
                Next recommended replacement: {formatDate(tracker.nextReplacementDate)} ({tracker.intervalDays} days).
              </p>
            </div>
          </div>
        )}

        {resolvedParams.error && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-3"
          >
            <AlertTriangle size={20} className="text-red-600 shrink-0" />
            <p className="text-sm text-red-700">{resolvedParams.error}</p>
          </div>
        )}

        {/* Welcome */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-[#0F172A] mb-1">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-[#475569]">
            {productInfo.name} · {quantity} {quantity === 1 ? "pack" : "packs"} on hand ·{" "}
            {tracker.intervalDays}-day replacement cycle
          </p>
        </div>

        {/* ── Caregiver Tab Toggle ── */}
        {isCaregiver && (
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl w-fit mb-8">
            <Link
              href="/web/dashboard"
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all min-h-[44px] ${
                activeView === "self"
                  ? "bg-white text-[#0F172A] shadow-sm"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <Clock size={15} />
              My Tracker
            </Link>
            <Link
              href="/web/dashboard?view=caregiver"
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all min-h-[44px] ${
                activeView === "caregiver"
                  ? "bg-white text-[#0F172A] shadow-sm"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <HeartHandshake size={15} />
              People I Manage ({managedPeople.length})
            </Link>
          </div>
        )}

        {activeView === "self" ? (
          <>
            {/* ── Tracker Hero ── */}
            <div className="bg-gradient-to-br from-[#0f172a] via-[#152244] to-[#1B365D] rounded-2xl p-6 sm:p-8 lg:p-10 text-white shadow-xl mb-6 relative overflow-hidden">
              <div className="absolute -right-20 -top-20 w-72 h-72 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

              <div className="relative z-10 flex flex-col lg:flex-row items-center gap-8 lg:gap-14">
                {/* Ring */}
                <div className="flex flex-col items-center shrink-0">
                  <div className="relative w-44 h-44 lg:w-48 lg:h-48 mb-4">
                    <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                      <circle
                        cx="60"
                        cy="60"
                        r="52"
                        fill="none"
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth="8"
                      />
                      <circle
                        cx="60"
                        cy="60"
                        r="52"
                        fill="none"
                        stroke={ringColor}
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={`${Math.max(
                          tracker.isOverdue ? 327 : 0,
                          (1 - tracker.progress / 100) * 327
                        )} 327`}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-5xl lg:text-6xl font-extrabold tracking-tight tabular-nums text-white">
                        {tracker.isOverdue ? tracker.daysOverdue : tracker.daysLeft}
                      </span>
                      <span className="text-sm text-slate-200 font-medium">
                        {tracker.isOverdue
                          ? tracker.daysOverdue === 1
                            ? "day overdue"
                            : "days overdue"
                          : tracker.daysLeft === 1
                          ? "day left"
                          : "days left"}
                      </span>
                    </div>
                  </div>
                  <span
                    role="status"
                    className={`px-4 py-1.5 rounded-full text-xs font-bold ${badgeClass}`}
                  >
                    {tracker.status.label}
                  </span>
                </div>

                {/* Key info + CTAs */}
                <div className="flex-1 w-full">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                    <div className="bg-white/10 border border-white/15 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-1.5">
                        <History size={14} className="text-slate-300" />
                        <span className="text-xs uppercase tracking-wider text-slate-300 font-semibold">
                          Started Set
                        </span>
                      </div>
                      <p className="text-lg font-bold text-white">
                        {formatDate(tracker.startDate)}
                      </p>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {tracker.elapsedDays === 0
                          ? "Today"
                          : `${tracker.elapsedDays} ${tracker.elapsedDays === 1 ? "day" : "days"} ago`}
                      </p>
                    </div>
                    <div className="bg-white/10 border border-white/15 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-1.5">
                        <Calendar size={14} className="text-slate-300" />
                        <span className="text-xs uppercase tracking-wider text-slate-300 font-semibold">
                          {tracker.isOverdue ? "Was Due" : "Next Swap"}
                        </span>
                      </div>
                      <p className="text-lg font-bold text-white">
                        {formatDate(tracker.nextReplacementDate)}
                      </p>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {tracker.isOverdue
                          ? "Time to replace your tubing"
                          : `in ${tracker.daysLeft} ${tracker.daysLeft === 1 ? "day" : "days"}`}
                      </p>
                    </div>
                  </div>

                  {/* Primary Actions */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <form action={markSelfReplaced}>
                      <input type="hidden" name="product_id" value={productInfo.id} />
                      <input type="hidden" name="quantity" value={quantity} />
                      <MarkReplacedButton />
                    </form>
                    <Link
                      href="/reorder"
                      className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm transition-all min-h-[48px]"
                    >
                      <ShoppingCart size={16} />
                      Reorder ({reorderTier.percent}% Off)
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Supply Warning / Overdue Banner ── */}
            {(supplyWarning || tracker.isOverdue) && (
              <div
                className={`flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl border mb-6 ${
                  tracker.isOverdue
                    ? "bg-red-50 border-red-200"
                    : "bg-amber-50 border-amber-200"
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    tracker.isOverdue ? "bg-red-100" : "bg-amber-100"
                  }`}
                >
                  <AlertTriangle
                    size={20}
                    className={tracker.isOverdue ? "text-red-600" : "text-amber-600"}
                  />
                </div>
                <div className="flex-1">
                  <p
                    className={`text-sm font-bold ${
                      tracker.isOverdue ? "text-red-900" : "text-amber-900"
                    }`}
                  >
                    {tracker.isOverdue ? "Replacement overdue" : "Supply running low"}
                  </p>
                  <p
                    className={`text-sm ${
                      tracker.isOverdue ? "text-red-700" : "text-amber-800"
                    }`}
                  >
                    {tracker.reorderDaysLeft <= 0
                      ? `Your tubing replacement is overdue. Save ${reorderTier.percent}% with code `
                      : `Your supply runs out around ${formatDate(supplyEndDate)} (${tracker.reorderDaysLeft} days). Save ${reorderTier.percent}% with code `}
                    <strong>{reorderTier.code}</strong>.
                  </p>
                </div>
                <Link
                  href="/reorder"
                  className={`shrink-0 inline-flex items-center justify-center px-4 py-2.5 text-white text-sm font-bold rounded-xl transition-all min-h-[44px] ${
                    tracker.isOverdue
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-amber-600 hover:bg-amber-700"
                  }`}
                >
                  Reorder Now
                </Link>
              </div>
            )}

            {/* ── Two-column: Supply + My Orders + Actions ── */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mb-6">
              {/* Left column: Supply Status + My Orders + Tubing History */}
              <div className="lg:col-span-3 space-y-5">
                {/* Supply Status Card */}
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm">
                  <h2 className="text-base font-bold text-[#0F172A] mb-4">Supply Status</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div>
                      <p className="text-xs font-medium text-[#64748B] mb-1">Cycle Used</p>
                      <p className="text-lg font-bold text-[#0F172A] tabular-nums">
                        {Math.round(tracker.progress)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-[#64748B] mb-1">Quantity</p>
                      <p className="text-lg font-bold text-[#0F172A]">
                        {quantity} {quantity === 1 ? "pack" : "packs"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-[#64748B] mb-1">Next Due</p>
                      <p
                        className={`text-lg font-bold ${
                          tracker.isOverdue
                            ? "text-red-600"
                            : supplyWarning
                            ? "text-amber-700"
                            : "text-[#0F172A]"
                        }`}
                      >
                        {formatDate(tracker.nextReplacementDate)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-[#64748B] mb-1">Reorder In</p>
                      <p
                        className={`text-lg font-bold tabular-nums ${
                          tracker.reorderDaysLeft <= 0
                            ? "text-red-600"
                            : supplyWarning
                            ? "text-amber-700"
                            : "text-[#0F172A]"
                        }`}
                      >
                        {tracker.reorderDaysLeft <= 0
                          ? "Now"
                          : `${tracker.reorderDaysLeft} days`}
                      </p>
                    </div>
                  </div>
                  <div className="mt-5">
                    <div className="w-full h-2.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          tracker.status.color === "emerald"
                            ? "bg-emerald-500"
                            : tracker.status.color === "amber"
                            ? "bg-amber-500"
                            : "bg-red-500"
                        }`}
                        style={{ width: `${tracker.progress}%` }}
                      />
                    </div>
                    <div className="flex justify-between mt-2 text-xs text-[#64748B]">
                      <span>Started {formatDate(tracker.startDate)}</span>
                      <span>Due {formatDate(tracker.nextReplacementDate)}</span>
                    </div>
                  </div>
                </div>

                {/* ── My Orders (persisted in Supabase `orders`) ── */}
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Receipt size={18} className="text-[#1B365D]" />
                      <h2 className="text-base font-bold text-[#0F172A]">My Orders</h2>
                    </div>
                    <Link
                      href="/reorder"
                      className="text-xs font-semibold text-[#0284C7] hover:underline"
                    >
                      New Order →
                    </Link>
                  </div>

                  {orders.length > 0 ? (
                    <div className="space-y-3">
                      {orders.map((order) => {
                        const badge = getOrderStatusBadge(order);
                        return (
                          <div
                            key={order.id}
                            className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <p className="text-sm font-bold text-[#0F172A] truncate">
                                  {getOrderItemSummary(order)}
                                </p>
                                <span
                                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                              </div>
                              <p className="text-xs text-[#475569]">
                                Qty: {order.quantity ?? 1} · Total:{" "}
                                <strong className="text-[#0F172A]">
                                  ${Number(order.total_amount ?? 0).toFixed(2)}
                                </strong>
                                {order.discount_code ? ` · Code ${order.discount_code}` : ""}
                              </p>
                              <p className="text-xs text-[#64748B] mt-0.5">
                                {formatShortDate(order.created_at)}
                                {order.purchase_source
                                  ? ` · via ${order.purchase_source.replace("_", " ")}`
                                  : ""}
                              </p>
                            </div>

                            {order.tracking_url ? (
                              <a
                                href={order.tracking_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#1B365D] hover:bg-[#F1F5F9] min-h-[36px]"
                              >
                                Track Package
                                <ExternalLink size={12} />
                              </a>
                            ) : order.checkout_url && order.status === "pending" ? (
                              <a
                                href={order.checkout_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0284C7] hover:bg-[#F0F9FF] min-h-[36px]"
                              >
                                Complete Checkout
                                <ExternalLink size={12} />
                              </a>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-6 bg-[#F8FAFC] rounded-xl border border-dashed border-[#CBD5E1]">
                      <p className="text-sm font-semibold text-[#475569] mb-1">
                        No orders yet
                      </p>
                      <p className="text-xs text-[#64748B] mb-3">
                        Website and mobile checkouts will automatically appear here.
                      </p>
                      <Link
                        href="/reorder"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B365D] text-white text-xs font-semibold hover:bg-[#2A4A7F]"
                      >
                        <ShoppingCart size={14} />
                        Reorder Supplies
                      </Link>
                    </div>
                  )}
                </div>

                {/* ── Logged Tubing Sets (`tracked_products`) ── */}
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-[#0F172A]">
                      Logged Tubing Sets
                    </h2>
                    <span className="text-xs font-medium text-[#64748B]">
                      {selfTrackedList.length} logged
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {selfTrackedList.slice(0, 5).map((item, idx) => {
                      const prod = getProductByIdOrSku(item.product_id);
                      const isCurrent = idx === 0;
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center gap-3 p-3.5 rounded-xl border ${
                            isCurrent
                              ? "bg-blue-50/70 border-blue-200"
                              : "bg-[#F8FAFC] border-[#E2E8F0]"
                          }`}
                        >
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                              isCurrent ? "bg-blue-100" : "bg-emerald-50"
                            }`}
                          >
                            {isCurrent ? (
                              <Clock size={16} className="text-blue-700" />
                            ) : (
                              <CheckCircle2 size={16} className="text-emerald-600" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-[#0F172A] truncate">
                              {prod.name}
                            </p>
                            <p className="text-xs text-[#475569]">
                              Started {formatShortDate(item.purchase_date || item.created_at)} ·
                              Due {formatShortDate(item.next_replacement_date)}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                              isCurrent
                                ? "bg-blue-100 text-blue-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {isCurrent ? "Current" : "Logged"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Alerts & Quick Actions */}
              <div className="lg:col-span-2 space-y-4">
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-sm">
                  <h2 className="text-base font-bold text-[#0F172A] mb-3">
                    Upcoming Alerts
                  </h2>
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#F1F5F9]">
                      <Bell size={16} className="text-amber-600 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[#0F172A]">
                          Swap reminder
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {formatDate(reminderDate)} (3 days before due date)
                        </p>
                      </div>
                    </div>
                    {(supplyWarning || tracker.isOverdue) && (
                      <div className="flex items-center gap-3 p-3 rounded-xl bg-amber-50 border border-amber-100">
                        <AlertTriangle size={16} className="text-amber-600 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-amber-900">
                            {tracker.isOverdue ? "Replacement overdue" : "Supply low"}
                          </p>
                          <p className="text-xs text-amber-700">
                            Due {formatDate(tracker.nextReplacementDate)}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <Link
                  href="/reorder"
                  className="group flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm hover:shadow-md hover:border-[#0EA5E9]/40 transition-all"
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                    <ShoppingCart size={20} className="text-[#0284C7]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#0F172A]">Reorder Supplies</p>
                    <p className="text-xs text-[#64748B]">
                      {reorderTier.label} · Save {reorderTier.percent}% with{" "}
                      <strong>{reorderTier.code}</strong>
                    </p>
                  </div>
                  <ChevronRight
                    size={18}
                    className="text-[#64748B] group-hover:translate-x-1 transition-transform shrink-0"
                  />
                </Link>

                <Link
                  href="/web/settings"
                  className="group flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm hover:shadow-md hover:border-[#0EA5E9]/40 transition-all"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#F1F5F9] flex items-center justify-center shrink-0">
                    <Settings size={20} className="text-[#475569]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#0F172A]">Tracker Settings</p>
                    <p className="text-xs text-[#64748B]">
                      Role, product, quantity & account
                    </p>
                  </div>
                  <ChevronRight
                    size={18}
                    className="text-[#64748B] group-hover:translate-x-1 transition-transform shrink-0"
                  />
                </Link>

                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-sm">
                  <h2 className="text-base font-bold text-[#0F172A] mb-3">Account</h2>
                  <div className="space-y-2">
                    {[
                      ["Email", user.email || "—"],
                      ["Product", productInfo.sku],
                      ["Qty on hand", `${quantity} ${quantity === 1 ? "pack" : "packs"}`],
                      ["Role", isCaregiver ? "Caregiver" : "Individual"],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="flex justify-between items-center py-1 gap-4"
                      >
                        <span className="text-xs font-medium text-[#64748B]">{label}</span>
                        <span className="text-xs font-semibold text-[#0F172A] truncate max-w-[200px]">
                          {value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* ── Caregiver View: `managed_people` ── */
          <div className="max-w-4xl">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2">
                <Heart size={18} className="text-rose-500" />
                <h2 className="text-lg font-extrabold text-[#0F172A]">
                  Managing {managedPeople.length}{" "}
                  {managedPeople.length === 1 ? "person" : "people"}
                </h2>
              </div>
              {managedPeople.length > 0 && (
                <CopySummaryButton summaryText={caregiverSummaryText} />
              )}
            </div>

            {urgentPeople.length > 0 && (
              <div className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 mb-5">
                <AlertTriangle size={20} className="text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-red-800 mb-0.5">
                    Immediate attention needed
                  </p>
                  <p className="text-sm text-red-700">
                    {urgentPeople.map((p) => p.name).join(", ")} — tubing overdue or due
                    within 3 days.
                  </p>
                </div>
              </div>
            )}

            {lowSupplyCount > 0 && (
              <a
                href={buildCartUrl(
                  lowSupplyCount,
                  Math.min(
                    ...managedPeople.map((p) => getPersonTracker(p.id).state.daysLeft)
                  ),
                  "web"
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-4 rounded-xl bg-gradient-to-r from-[#1B365D] to-[#0284C7] mb-5 hover:opacity-95 transition-opacity shadow-sm"
              >
                <Package size={20} className="text-white shrink-0" />
                <div>
                  <p className="text-sm font-bold text-white">
                    {lowSupplyCount}{" "}
                    {lowSupplyCount === 1 ? "person needs" : "people need"} supplies soon
                  </p>
                  <p className="text-xs text-white/90">
                    Order replacement tubing for everyone →
                  </p>
                </div>
              </a>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center">
                    <Users size={18} className="text-blue-600" />
                  </div>
                  <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                    People
                  </span>
                </div>
                <p className="text-3xl font-extrabold text-[#0F172A] tabular-nums">
                  {managedPeople.length}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center">
                    <CheckCircle2 size={18} className="text-emerald-600" />
                  </div>
                  <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                    On Track
                  </span>
                </div>
                <p className="text-3xl font-extrabold text-[#0F172A] tabular-nums">
                  {managedPeople.length - needsAttention}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                      needsAttention > 0 ? "bg-amber-50" : "bg-slate-50"
                    }`}
                  >
                    <AlertTriangle
                      size={18}
                      className={needsAttention > 0 ? "text-amber-600" : "text-slate-500"}
                    />
                  </div>
                  <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                    Needs Attention
                  </span>
                </div>
                <p
                  className={`text-3xl font-extrabold tabular-nums ${
                    needsAttention > 0 ? "text-amber-700" : "text-[#0F172A]"
                  }`}
                >
                  {needsAttention}
                </p>
              </div>
            </div>

            {sortedPeople.length > 0 ? (
              <div className="space-y-4 mb-6">
                {sortedPeople.map((person) => {
                  const { tracked, product, state } = getPersonTracker(person.id);
                  const depRingColor =
                    state.status.color === "emerald"
                      ? "#10b981"
                      : state.status.color === "amber"
                      ? "#f59e0b"
                      : "#ef4444";
                  const badgeCls =
                    state.status.color === "emerald"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : state.status.color === "amber"
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-red-50 text-red-800 border-red-200";

                  return (
                    <div
                      key={person.id}
                      className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden hover:shadow-md transition-shadow"
                    >
                      <div className="flex flex-col sm:flex-row items-stretch">
                        <div className="flex items-center gap-5 p-5 sm:p-6 flex-1">
                          <div className="relative w-16 h-16 shrink-0">
                            <svg
                              viewBox="0 0 60 60"
                              className="w-full h-full -rotate-90"
                            >
                              <circle
                                cx="30"
                                cy="30"
                                r="25"
                                fill="none"
                                stroke="#E2E8F0"
                                strokeWidth="4"
                              />
                              <circle
                                cx="30"
                                cy="30"
                                r="25"
                                fill="none"
                                stroke={depRingColor}
                                strokeWidth="4"
                                strokeLinecap="round"
                                strokeDasharray={`${(1 - state.progress / 100) * 157} 157`}
                              />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                              <span className="text-lg font-extrabold text-[#0F172A] leading-none tabular-nums">
                                {state.isOverdue ? state.daysOverdue : state.daysLeft}
                              </span>
                              <span className="text-[10px] text-[#64748B]">
                                {state.isOverdue ? "over" : "days"}
                              </span>
                            </div>
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <h3 className="text-base font-bold text-[#0F172A] truncate">
                                {person.name}
                              </h3>
                              <span
                                className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${badgeCls}`}
                              >
                                {state.status.label}
                              </span>
                            </div>
                            <p className="text-xs text-[#475569]">
                              {product.name} · Qty: {tracked?.quantity || 1} · Next swap{" "}
                              {formatDate(state.nextReplacementDate)}
                            </p>
                            {person.notes && (
                              <p className="text-xs text-[#64748B] mt-0.5">{person.notes}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex sm:flex-col items-center justify-end gap-2 px-5 py-3 sm:py-5 sm:border-l border-t sm:border-t-0 border-[#F1F5F9] bg-[#FAFBFC]">
                          <form action={markDependentReplaced}>
                            <input type="hidden" name="dependent_id" value={person.id} />
                            <button
                              type="submit"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap cursor-pointer min-h-[40px]"
                            >
                              <RotateCcw size={14} />
                              Log New Set
                            </button>
                          </form>
                          <form action={deleteDependent}>
                            <input type="hidden" name="dependent_id" value={person.id} />
                            <button
                              type="submit"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors whitespace-nowrap cursor-pointer min-h-[40px]"
                            >
                              <Trash2 size={14} />
                              Remove
                            </button>
                          </form>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-10 text-center mb-6">
                <div className="w-16 h-16 rounded-2xl bg-[#F1F5F9] flex items-center justify-center mx-auto mb-4">
                  <Users size={28} className="text-[#64748B]" />
                </div>
                <h3 className="text-lg font-bold text-[#0F172A] mb-1">
                  No people added yet
                </h3>
                <p className="text-sm text-[#64748B] max-w-sm mx-auto">
                  Add family members or patients below to start tracking their tubing
                  replacement schedules.
                </p>
              </div>
            )}

            <div className="bg-white rounded-2xl border-2 border-dashed border-[#CBD5E1] shadow-sm overflow-hidden">
              <form action={addDependent}>
                <div className="p-5 sm:p-6">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                      <Plus size={18} className="text-blue-600" />
                    </div>
                    <h3 className="text-base font-bold text-[#0F172A]">Add a Person</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="dependent-name"
                        className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5"
                      >
                        Name *
                      </label>
                      <input
                        id="dependent-name"
                        type="text"
                        name="name"
                        required
                        placeholder="e.g. Mom, John"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="dependent-sku"
                        className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5"
                      >
                        Product
                      </label>
                      <select
                        id="dependent-sku"
                        name="product_sku"
                        defaultValue={PRODUCT_CATALOG[0].id}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all"
                      >
                        {PRODUCT_CATALOG.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="dependent-qty"
                        className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5"
                      >
                        Quantity
                      </label>
                      <input
                        id="dependent-qty"
                        type="number"
                        name="quantity"
                        defaultValue={1}
                        min={1}
                        max={12}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all"
                      />
                    </div>
                  </div>
                </div>
                <div className="px-5 sm:px-6 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0]">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1B365D] text-white text-sm font-bold rounded-xl hover:bg-[#152244] transition-colors shadow-sm cursor-pointer min-h-[44px]"
                  >
                    <UserPlus size={16} />
                    Add Person
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* ── Footer ── */}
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
