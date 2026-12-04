"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Sparkles } from "lucide-react";

export default function AppWelcomePage() {
  return (
    <div className="page-container justify-center items-center text-center pb-8">
      <Image
        src="/logo.png"
        alt="OxiSure Tech"
        width={240}
        height={72}
        className="h-16 w-auto mb-5"
      />

      <div className="w-24 h-24 rounded-full bg-[var(--color-primary)]/10 flex items-center justify-center mb-4 animate-fade-up">
        <Sparkles size={40} className="text-[var(--color-primary)]" />
      </div>

      <h1 className="text-2xl font-bold text-[#0F172A] mb-3">Welcome to OxiSureTech Solutions</h1>
      <p className="text-base text-[#475569] max-w-xs mx-auto mb-2">
        We&apos;ll help you keep your oxygen tubing fresh and your replacements on
        schedule.
      </p>
      <p className="text-sm text-[#64748B] max-w-xs mx-auto mb-10">
        This quick setup takes about 1 minute.
      </p>

      <div className="w-full mt-auto space-y-3">
        <Link
          href="/app/login"
          className="w-full inline-flex items-center justify-center px-8 py-4 rounded-xl bg-[#1B365D] hover:bg-[#2A4A7F] text-white font-semibold text-lg shadow-md transition-all min-h-[56px]"
        >
          Let&apos;s Get Started
        </Link>
        <Link
          href="/"
          className="block text-center text-sm text-[#64748B] hover:text-[#0F172A] transition-colors py-2"
        >
          ← Back
        </Link>
      </div>
    </div>
  );
}
