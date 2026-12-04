"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Button from "@/components/ui/Button";
import StepIndicator from "@/components/ui/StepIndicator";
import ProductCard from "@/components/ui/ProductCard";
import { submitProduct } from "@/app/actions";
import { PRODUCT_CATALOG } from "@/utils/tracker";

const STEPS = ["Type", "Product", "Quantity", "Alerts", "Done"];

export default function AppConfirmProductPage() {
  const [selectedSku, setSelectedSku] = useState<string>(PRODUCT_CATALOG[0].sku);
  const [showPicker, setShowPicker] = useState(false);

  const selectedProduct =
    PRODUCT_CATALOG.find((p) => p.sku === selectedSku) || PRODUCT_CATALOG[0];

  return (
    <div className="page-container pb-8">
      <header className="flex items-center justify-center py-2">
        <Image
          src="/logo.png"
          alt="OxiSure Tech"
          width={240}
          height={72}
          className="h-16 w-auto"
        />
      </header>

      <StepIndicator steps={STEPS} currentStep={1} />

      <section className="mb-4">
        <h1 className="text-xl font-bold text-[#0F172A] mb-2">Confirm Your Product</h1>
        <p className="text-sm text-[#475569]">
          Confirm the OxiSureTech Solutions tubing you use so we can track your schedule accurately.
        </p>
      </section>

      <section className="mb-4">
        <ProductCard
          name={selectedProduct.name}
          description={selectedProduct.subtitle}
          selected={true}
        />
      </section>

      {showPicker && (
        <div className="mb-4 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
          <p className="text-xs font-semibold text-[#475569] uppercase tracking-wider">
            Select your product
          </p>
          {PRODUCT_CATALOG.map((item) => (
            <button
              key={item.sku}
              type="button"
              onClick={() => {
                setSelectedSku(item.sku);
                setShowPicker(false);
              }}
              className={`w-full text-left p-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer min-h-[44px] ${
                item.sku === selectedSku
                  ? "bg-[#1B365D] text-white border-[#1B365D]"
                  : "bg-white text-[#0F172A] border-[#E2E8F0] hover:border-[#0EA5E9]"
              }`}
            >
              <span className="block font-semibold">{item.name}</span>
              <span
                className={`text-xs ${
                  item.sku === selectedSku ? "text-white/80" : "text-[#64748B]"
                }`}
              >
                {item.subtitle}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl p-4 mb-5">
        <p className="text-sm text-[#0C5A8A] font-medium">
          Recommended replacement cycle: <strong>Every 30 days</strong>
        </p>
        <p className="text-xs text-[#475569] mt-1">
          Based on medical guidelines for continuous-use oxygen tubing.
        </p>
      </div>

      <section className="mt-auto space-y-3">
        <form action={() => submitProduct(selectedSku)}>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            icon={<ArrowRight size={20} />}
          >
            Yes, This Is Correct
          </Button>
        </form>
        <Button
          type="button"
          variant="ghost"
          size="md"
          fullWidth
          onClick={() => setShowPicker(!showPicker)}
        >
          {showPicker ? "Hide product options" : "Choose a different product"}
        </Button>
        <Link
          href="/app/user-type"
          className="block text-center text-sm text-[#64748B] hover:text-[#0F172A] transition-colors py-2"
        >
          ← Back
        </Link>
      </section>
    </div>
  );
}
