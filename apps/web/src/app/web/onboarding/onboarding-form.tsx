"use client";

import React, { useState } from "react";
import { User, Users, ArrowRight, Minus, Plus, PackageCheck } from "lucide-react";
import RadioCard from "@/components/ui/RadioCard";
import Button from "@/components/ui/Button";
import { submitWebOnboarding } from "@/app/actions";
import { PRODUCT_CATALOG } from "@/utils/tracker";
import { trackEvent } from "@/utils/ga";

export default function WebOnboardingForm() {
  const [userType, setUserType] = useState<"individual" | "caregiver">("individual");
  const [productId, setProductId] = useState<string>(PRODUCT_CATALOG[0].id);
  const [quantity, setQuantity] = useState(1);

  return (
    <form
      action={submitWebOnboarding}
      onSubmit={() => {
        trackEvent("complete_onboarding", {
          role: userType,
          product_id: productId,
          quantity,
        });
      }}
      className="space-y-6"
    >
      <input type="hidden" name="userType" value={userType} />
      <input type="hidden" name="quantity" value={quantity} />

      <div>
        <p className="text-sm font-semibold text-[#0F172A] mb-3">
          Who are you tracking supplies for?
        </p>
        <div className="space-y-3" role="radiogroup" aria-label="Account role">
          <RadioCard
            value="individual"
            label="Just for me"
            description="Track my own oxygen tubing replacements and reorder reminders."
            icon={<User size={18} />}
            selected={userType === "individual"}
            onSelect={() => setUserType("individual")}
          />
          <RadioCard
            value="caregiver"
            label="I'm a caregiver"
            description="Manage replacement schedules for family members or patients."
            icon={<Users size={18} />}
            selected={userType === "caregiver"}
            onSelect={() => setUserType("caregiver")}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="onboarding-product"
          className="block text-sm font-semibold text-[#0F172A] mb-2"
        >
          Which tubing pack are you using?
        </label>
        <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] mb-2">
          <div className="w-10 h-10 rounded-lg bg-[#1B365D]/10 flex items-center justify-center shrink-0">
            <PackageCheck size={20} className="text-[#1B365D]" />
          </div>
          <select
            id="onboarding-product"
            name="product_sku"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="flex-1 bg-transparent text-sm font-semibold text-[#0F172A] focus:outline-none min-h-[44px]"
          >
            {PRODUCT_CATALOG.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <p className="text-xs text-[#64748B]">
          Recommended replacement cycle: every 90 days.
        </p>
      </div>

      <div>
        <span className="block text-sm font-semibold text-[#0F172A] mb-2">
          How many packs do you have on hand?
        </span>
        <div className="flex items-center justify-between p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <div>
            <p className="text-sm font-semibold text-[#0F172A]">
              {quantity} {quantity === 1 ? "pack" : "packs"}
            </p>
            <p className="text-xs text-[#64748B]">
              Approx. {quantity * 90} days of total supply
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              disabled={quantity <= 1}
              className="w-11 h-11 rounded-full border border-[#CBD5E1] bg-white flex items-center justify-center text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
            >
              <Minus size={18} />
            </button>
            <span
              aria-live="polite"
              className="w-8 text-center text-xl font-bold text-[#0F172A] tabular-nums"
            >
              {quantity}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => setQuantity(Math.min(12, quantity + 1))}
              disabled={quantity >= 12}
              className="w-11 h-11 rounded-full bg-[#1B365D] text-white flex items-center justify-center hover:bg-[#2A4A7F] disabled:opacity-40 cursor-pointer"
            >
              <Plus size={18} />
            </button>
          </div>
        </div>
      </div>

      <Button type="submit" variant="primary" fullWidth size="lg" icon={<ArrowRight size={20} />}>
        Start My Tracker
      </Button>
    </form>
  );
}
