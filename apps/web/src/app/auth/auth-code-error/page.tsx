import React from "react";
import Image from "next/image";
import Link from "next/link";
import Card from "@/components/ui/Card";
import { AlertCircle } from "lucide-react";

export default function AuthCodeError() {
  return (
    <div className="page-container justify-center pb-8">
      <header className="flex items-center justify-center py-2 mb-4">
        <Image
          src="/logo.png"
          alt="OxiSure Tech"
          width={240}
          height={72}
          className="h-16 w-auto"
        />
      </header>

      <Card bordered className="mb-6 p-6 animate-fade-up">
        <div className="flex flex-col items-center text-center gap-4">
          <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center">
            <AlertCircle size={24} className="text-red-600" />
          </div>

          <div>
            <h1 className="text-xl font-bold text-[#0F172A] mb-2">
              Link Expired or Invalid
            </h1>
            <p className="text-sm text-[#475569]">
              The sign-in link you clicked is no longer valid. It may have expired or
              already been used.
            </p>
          </div>

          <Link
            href="/web/start"
            className="w-full mt-2 inline-flex items-center justify-center px-6 py-3.5 rounded-xl bg-[#1B365D] hover:bg-[#2A4A7F] text-white font-semibold text-base shadow-md transition-all min-h-[48px]"
          >
            Request New Link
          </Link>
        </div>
      </Card>

      <p className="text-center text-xs text-[#64748B] mt-auto pt-4">
        Need help? Contact{" "}
        <a
          href="mailto:support@oxisuretechsolutions.com"
          className="text-[#0284C7] hover:underline"
        >
          support@oxisuretechsolutions.com
        </a>
      </p>
    </div>
  );
}
