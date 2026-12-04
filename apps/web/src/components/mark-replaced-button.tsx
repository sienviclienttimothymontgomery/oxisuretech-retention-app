"use client";

import React from "react";
import { useFormStatus } from "react-dom";
import { RefreshCw, Loader2 } from "lucide-react";
import { trackEvent } from "@/utils/ga";

export default function MarkReplacedButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      onClick={() => trackEvent("log_tubing_set", { source: "web_dashboard" })}
      className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-white text-[#0F172A] font-bold text-sm rounded-xl hover:bg-slate-50 transition-all shadow-lg hover:shadow-xl hover:scale-[1.01] disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer min-h-[48px]"
    >
      {pending ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />}
      {pending ? "Logging New Set..." : "Log New Tubing Set"}
    </button>
  );
}
