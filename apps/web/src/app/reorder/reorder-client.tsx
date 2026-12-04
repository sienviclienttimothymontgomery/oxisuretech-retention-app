"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Tag,
  ExternalLink,
  ShoppingCart,
  Check,
  Shield,
  Truck,
  RotateCcw,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { getDiscountTier } from "@oxisuretech/core";
import { confirmReorderAndReset, recordWebsiteCheckoutOrder } from "@/app/actions";
import {
  PRODUCT_CATALOG,
  buildShopifyVariantCartUrl,
  getProductByIdOrSku,
} from "@/utils/tracker";
import { trackEvent } from "@/utils/ga";

interface ReorderClientProps {
  initialProductId: string;
  initialQuantity: number;
  reorderDaysLeft: number;
  isAuthenticated: boolean;
}

const FREE_SHIPPING_THRESHOLD = 50;
const FLAT_SHIPPING_RATE = 5.99;

export default function ReorderClient({
  initialProductId,
  initialQuantity,
  reorderDaysLeft,
  isAuthenticated,
}: ReorderClientProps) {
  const [selectedProductId, setSelectedProductId] = useState(initialProductId);
  const [quantity, setQuantity] = useState(Math.max(1, initialQuantity));
  const [openedCheckout, setOpenedCheckout] = useState(false);
  const [recordingOrder, setRecordingOrder] = useState(false);
  const [savedOrderId, setSavedOrderId] = useState<string | null>(null);

  const product = getProductByIdOrSku(selectedProductId);
  const tier = getDiscountTier(reorderDaysLeft);
  const price = product.price;
  const cartUrl = buildShopifyVariantCartUrl(
    product.variantId,
    quantity,
    tier.code,
    "web"
  );

  const subtotal = price * quantity;
  const discountAmount = subtotal * (tier.percent / 100);
  const discountedSubtotal = subtotal - discountAmount;
  const qualifiesFreeShipping = discountedSubtotal >= FREE_SHIPPING_THRESHOLD;
  const shippingCost = qualifiesFreeShipping ? 0 : FLAT_SHIPPING_RATE;
  const estimatedTotal = discountedSubtotal + shippingCost;
  const amountToFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - discountedSubtotal);

  const handleCheckoutClick = async () => {
    setOpenedCheckout(true);
    trackEvent("begin_checkout", {
      currency: "USD",
      value: Number(estimatedTotal.toFixed(2)),
      coupon: tier.code,
      items: [
        {
          item_id: product.sku,
          item_name: product.name,
          price: product.price,
          quantity,
        },
      ],
    });
    if (!isAuthenticated) {
      window.open(cartUrl, "_blank", "noopener,noreferrer");
      return;
    }

    setRecordingOrder(true);
    try {
      const res = await recordWebsiteCheckoutOrder({
        productId: product.id,
        quantity,
        discountPercent: tier.percent,
        discountCode: tier.code,
        subtotal,
        totalAmount: estimatedTotal,
        checkoutUrl: cartUrl,
      });
      if (res.ok && res.orderId) {
        setSavedOrderId(res.orderId);
      }
    } catch (e) {
      console.error("Failed to record checkout order:", e);
    } finally {
      setRecordingOrder(false);
      window.open(cartUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F0F4F8] via-[#E8F0FE] to-[#F0F4F8]">
      {/* Top nav bar */}
      <nav className="bg-white/90 backdrop-blur-md border-b border-[var(--color-border)] sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link
            href={isAuthenticated ? "/web/dashboard" : "/"}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#475569] hover:text-[#0F172A] transition-colors min-h-[44px]"
          >
            <ArrowLeft size={16} />
            {isAuthenticated ? "Back to Dashboard" : "Back to Home"}
          </Link>
          <Link
            href={isAuthenticated ? "/web/dashboard" : "/"}
            className="flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <Image
              src="/logo-icon.png"
              alt="OxiSureTech Solutions"
              width={32}
              height={32}
              priority
              className="h-8 w-8 object-contain"
            />
            <span className="text-sm sm:text-base font-bold text-[#1B365D] tracking-tight hidden sm:inline">
              OxiSure<span className="text-[#0EA5E9]">Tech</span> Solutions
            </span>
          </Link>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Hero discount banner */}
        <div className="bg-gradient-to-r from-[#1B365D] via-[#2A4A7F] to-[#0284C7] rounded-2xl p-6 sm:p-8 mb-8 text-white shadow-lg relative overflow-hidden">
          <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3 mb-2">
                <Tag size={22} className="text-sky-200" />
                <span className="text-3xl font-extrabold text-white">
                  {tier.percent}% Off
                </span>
                <span className="bg-white/20 text-white text-xs font-semibold px-3 py-1 rounded-full backdrop-blur-sm">
                  {tier.label}
                </span>
              </div>
              <p className="text-white/90 text-sm sm:text-base max-w-md">{tier.message}</p>
              <p className="text-white/80 text-xs mt-1.5">
                Code <strong className="text-white">{tier.code}</strong> is automatically
                applied in your Shopify cart.
              </p>
            </div>
            <div className="flex flex-col md:items-end">
              <span className="text-white/70 text-xs line-through">
                ${subtotal.toFixed(2)}
              </span>
              <span className="text-4xl font-extrabold text-white tabular-nums">
                ${discountedSubtotal.toFixed(2)}
              </span>
              <span className="text-white/80 text-xs">
                items after {tier.percent}% discount
              </span>
            </div>
          </div>
        </div>

        {/* Two-column layout for desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* Left: Product selection & details */}
          <div className="lg:col-span-3 space-y-6">
            <h1 className="text-xl font-bold text-[#0F172A]">Your Reorder</h1>

            {/* Pack selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PRODUCT_CATALOG.map((item) => {
                const isSelected = item.id === selectedProductId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedProductId(item.id)}
                    className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                      isSelected
                        ? "bg-white border-[#1B365D] shadow-md"
                        : "bg-white/70 border-[#E2E8F0] hover:border-[#94A3B8]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-bold text-[#0F172A]">
                        {item.id === "prod-002" ? "2 Pack (Value)" : "1 Pack"}
                      </span>
                      <span className="text-sm font-extrabold text-[#1B365D]">
                        ${item.price.toFixed(2)}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B]">{item.subtitle}</p>
                  </button>
                );
              })}
            </div>

            {/* Selected Product Card */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6">
              <div className="flex items-start gap-5">
                <div className="w-24 h-24 rounded-xl bg-[#F8FAFC] flex items-center justify-center overflow-hidden shrink-0 border border-[#E2E8F0]">
                  <Image
                    src="/product-tubing.png"
                    alt={product.name}
                    width={80}
                    height={80}
                    className="object-contain"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="font-bold text-[#0F172A] text-lg">{product.name}</h2>
                  <p className="text-sm text-[#475569] mt-1">{product.subtitle}</p>
                  <p className="text-xs text-[#64748B] mt-1">SKU: {product.sku}</p>
                  <div className="flex items-baseline gap-2 mt-3">
                    <span className="text-xl font-bold text-[#0F172A]">
                      ${price.toFixed(2)}
                    </span>
                    <span className="text-sm text-[#64748B] line-through">
                      ${product.compareAtPrice.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quantity control */}
              <div className="mt-6 pt-5 border-t border-[#E2E8F0] flex items-center justify-between gap-4">
                <div>
                  <span className="text-sm font-semibold text-[#0F172A] block">
                    Quantity
                  </span>
                  <span className="text-xs text-[#64748B]">
                    {quantity * product.replacementIntervalDays} days of supply ({quantity}{" "}
                    {quantity === 1 ? "pack" : "packs"})
                  </span>
                </div>
                <div className="flex items-center border border-[#CBD5E1] rounded-xl overflow-hidden">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1}
                    className="w-12 h-12 flex items-center justify-center text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-40 transition-colors font-bold text-lg cursor-pointer"
                  >
                    −
                  </button>
                  <span
                    aria-live="polite"
                    className="w-12 h-12 flex items-center justify-center font-bold text-[#0F172A] border-x border-[#CBD5E1] bg-[#F8FAFC] tabular-nums"
                  >
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity(Math.min(12, quantity + 1))}
                    disabled={quantity >= 12}
                    className="w-12 h-12 flex items-center justify-center text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-40 transition-colors font-bold text-lg cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {!qualifiesFreeShipping && (
                <div className="mt-4 p-3 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] text-xs text-[#0C5A8A] flex items-center gap-2">
                  <Truck size={15} className="shrink-0" />
                  <span>
                    Add 1 more pack (${amountToFreeShipping.toFixed(2)} away) or choose the
                    2 Pack to unlock <strong>Free Shipping</strong>.
                  </span>
                </div>
              )}
            </div>

            {/* Trust badges */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  icon: Shield,
                  label: "Medical-Grade Quality",
                  color: "text-emerald-600",
                },
                {
                  icon: Truck,
                  label: "Free Shipping over $50",
                  color: "text-blue-600",
                },
                {
                  icon: RotateCcw,
                  label: "90-Day Replacement Cycle",
                  color: "text-violet-600",
                },
              ].map(({ icon: Icon, label, color }) => (
                <div
                  key={label}
                  className="bg-white rounded-xl border border-[#E2E8F0] p-4 text-center"
                >
                  <Icon size={20} className={`${color} mx-auto mb-2`} />
                  <p className="text-xs font-semibold text-[#475569]">{label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Order summary + CTA */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 sticky top-20">
              <h2 className="text-lg font-bold text-[#0F172A] mb-5">Order Summary</h2>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[#475569]">
                    Subtotal ({quantity} {quantity === 1 ? "item" : "items"})
                  </span>
                  <span className="text-sm font-medium text-[#0F172A] tabular-nums">
                    ${subtotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-emerald-700">
                  <div className="flex items-center gap-1.5">
                    <Tag size={14} />
                    <span className="text-sm font-semibold">
                      {tier.percent}% discount ({tier.code})
                    </span>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    −${discountAmount.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[#475569]">Estimated shipping</span>
                  <span
                    className={`text-sm font-semibold tabular-nums ${
                      qualifiesFreeShipping ? "text-emerald-700" : "text-[#0F172A]"
                    }`}
                  >
                    {qualifiesFreeShipping ? "Free" : `$${shippingCost.toFixed(2)}`}
                  </span>
                </div>

                <div className="border-t border-[#E2E8F0] pt-4 mt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-[#0F172A]">
                      Estimated Total
                    </span>
                    <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                      ${estimatedTotal.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] mt-1">
                    Taxes calculated at Shopify checkout.
                  </p>
                </div>
              </div>

              <div className="mt-4 bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2">
                <Check size={16} className="text-emerald-700 shrink-0" />
                <span className="text-xs text-emerald-800">
                  <strong>{tier.code}</strong> — {tier.percent}% off applied automatically
                </span>
              </div>

              {/* Checkout CTA — saves website checkout into My Orders then opens Shopify */}
              <button
                type="button"
                onClick={handleCheckoutClick}
                disabled={recordingOrder}
                className="mt-6 w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-[#1B365D] hover:bg-[#2A4A7F] active:bg-[#0F1F3D] text-white font-semibold text-base shadow-md transition-all min-h-[56px] cursor-pointer disabled:opacity-70"
              >
                {recordingOrder ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <ShoppingCart size={18} />
                )}
                {recordingOrder ? "Saving Order..." : "Checkout on Shopify"}
                <ExternalLink size={15} className="opacity-80" />
              </button>

              {savedOrderId && (
                <p
                  role="status"
                  className="text-center text-xs font-semibold text-emerald-700 mt-2.5"
                >
                  Added to My Orders on your account.
                </p>
              )}

              <p className="text-center text-xs text-[#64748B] mt-2">
                Opens Shopify in a new tab with your cart and discount pre-loaded.
              </p>

              {/* Post-checkout cycle reset action for authenticated users */}
              {isAuthenticated && (
                <div
                  className={`mt-5 pt-5 border-t border-[#E2E8F0] ${
                    openedCheckout ? "animate-fade-up" : ""
                  }`}
                >
                  <p className="text-xs font-semibold text-[#475569] mb-2.5 text-center">
                    {openedCheckout
                      ? "Finished checking out on Shopify?"
                      : "Already placed your reorder?"}
                  </p>
                  <form
                    action={confirmReorderAndReset}
                    onSubmit={() => {
                      trackEvent("reorder_confirmed", {
                        currency: "USD",
                        value: Number(estimatedTotal.toFixed(2)),
                        item_id: product.sku,
                        quantity,
                        coupon: tier.code,
                      });
                    }}
                  >
                    <input type="hidden" name="quantity" value={quantity} />
                    <input type="hidden" name="product_id" value={product.id} />
                    <input type="hidden" name="order_id" value={savedOrderId || ""} />
                    <input type="hidden" name="discount_percent" value={tier.percent} />
                    <input type="hidden" name="discount_code" value={tier.code} />
                    <input type="hidden" name="subtotal" value={subtotal.toFixed(2)} />
                    <input
                      type="hidden"
                      name="total_amount"
                      value={estimatedTotal.toFixed(2)}
                    />
                    <input type="hidden" name="checkout_url" value={cartUrl} />
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-semibold text-sm transition-colors cursor-pointer min-h-[48px]"
                    >
                      <CheckCircle2 size={17} />
                      I Placed My Order — Log New Tubing Set
                    </button>
                  </form>
                </div>
              )}

              <div className="mt-6 pt-4 border-t border-[#E2E8F0] flex items-center justify-center gap-5 text-[#64748B]">
                <div className="flex items-center gap-1.5 text-xs font-medium">
                  <Shield size={13} />
                  SSL Secure
                </div>
                <div className="flex items-center gap-1.5 text-xs font-medium">
                  <Check size={13} />
                  Verified Store
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
