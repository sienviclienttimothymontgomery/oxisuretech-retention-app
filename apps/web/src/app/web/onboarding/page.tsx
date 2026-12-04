import React from "react";
import Image from "next/image";
import StepIndicator from "@/components/ui/StepIndicator";
import Card from "@/components/ui/Card";
import WebOnboardingForm from "./onboarding-form";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";

const STEPS = ["Sign In", "Setup", "Track"];

export default async function WebOnboarding({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const resolvedParams = await searchParams;
  const errorMsg = resolvedParams.error;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return redirect("/web/start");

  const { data: existingTracked } = await supabase
    .from("tracked_products")
    .select("id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (existingTracked) {
    return redirect("/web/dashboard");
  }

  return (
    <div className="page-container pb-10">
      <header className="flex items-center justify-center py-2 mb-2">
        <Image
          src="/logo.png"
          alt="OxiSureTech Solutions"
          width={240}
          height={72}
          className="h-16 w-auto"
        />
      </header>

      <StepIndicator steps={STEPS} currentStep={1} />

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"
        >
          <p className="font-semibold mb-1 text-red-800">Failed to save profile</p>
          <p className="text-red-700">{errorMsg}</p>
        </div>
      )}

      <section className="mb-5 animate-fade-up">
        <h1 className="text-2xl font-bold text-[#0F172A] mb-1.5">
          Personalize Your Tracker
        </h1>
        <p className="text-sm text-[#475569]">
          Tell us how you use your oxygen tubing so we can time your reminders and
          reorders accurately.
        </p>
      </section>

      <Card bordered className="mb-6">
        <WebOnboardingForm />
      </Card>

      <p className="text-center text-xs text-[#64748B] mt-auto pt-2">
        You can update your role, product, or quantity anytime in Settings.
      </p>
    </div>
  );
}
