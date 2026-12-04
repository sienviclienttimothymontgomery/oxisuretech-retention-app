"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, CheckCircle2, ArrowRight } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import Button from "@/components/ui/Button";
import InputField from "@/components/ui/InputField";

export default function ResetPasswordPage() {
  const router = useRouter();
  const supabase = createClient();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setSuccess(true);
    setTimeout(() => {
      router.push("/web/dashboard");
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F0F4F8] via-[#E8F0FE] to-[#F0F4F8] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <header className="flex items-center justify-center mb-8">
          <Image
            src="/logo.png"
            alt="OxiSure Tech"
            width={220}
            height={66}
            priority
            className="h-14 w-auto mix-blend-multiply"
          />
        </header>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-lg p-6 sm:p-8">
          {success ? (
            <div className="text-center py-4">
              <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 size={32} className="text-emerald-600" />
              </div>
              <h1 className="text-xl font-bold text-[#0F172A] mb-2">
                Password Updated
              </h1>
              <p className="text-sm text-[#475569] mb-6">
                Your password has been changed. Redirecting you to your dashboard...
              </p>
              <Link
                href="/web/dashboard"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#1B365D] hover:bg-[#2A4A7F] text-white font-semibold text-sm min-h-[48px]"
              >
                Go to Dashboard
                <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <>
              <div className="w-12 h-12 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] flex items-center justify-center mb-4">
                <KeyRound size={22} className="text-[#0284C7]" />
              </div>
              <h1 className="text-2xl font-bold text-[#0F172A] mb-1">
                Set a New Password
              </h1>
              <p className="text-sm text-[#475569] mb-6">
                Enter a new password for your OxiSureTech Solutions account.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 font-medium"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <InputField
                  label="New password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  required
                />
                <InputField
                  label="Confirm new password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  required
                />
                <Button type="submit" loading={loading} fullWidth size="lg">
                  Update Password
                </Button>
              </form>

              <div className="mt-6 text-center">
                <Link
                  href="/web/start"
                  className="text-sm font-medium text-[#64748B] hover:text-[#1B365D]"
                >
                  ← Back to Sign In
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
