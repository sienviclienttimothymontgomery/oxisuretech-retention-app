"use client";

import React, { useState } from "react";
import { ClipboardCopy, Check } from "lucide-react";

interface CopySummaryButtonProps {
  summaryText: string;
}

export default function CopySummaryButton({ summaryText }: CopySummaryButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement("textarea");
      textarea.value = summaryText;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold transition-colors cursor-pointer min-h-[36px] ${
        copied
          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
          : "bg-[#F0F9FF] border-[#BAE6FD] text-[#0C5A8A] hover:bg-[#E0F2FE]"
      }`}
    >
      {copied ? <Check size={14} /> : <ClipboardCopy size={14} />}
      {copied ? "Copied Summary" : "Copy Summary"}
    </button>
  );
}
