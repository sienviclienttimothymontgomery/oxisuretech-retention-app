"use client";

import React, { useState } from "react";
import { AlertOctagon, Mail } from "lucide-react";

interface DeleteAccountButtonProps {
  email?: string;
}

export default function DeleteAccountButton({ email }: DeleteAccountButtonProps) {
  const [confirming, setConfirming] = useState(false);

  const mailtoSubject = encodeURIComponent("OxiSureTech Solutions — Account Deletion Request");
  const mailtoBody = encodeURIComponent(
    `Hello OxiSureTech Solutions Support,\n\nPlease permanently delete my account and associated tracker data.\n\nAccount email: ${email || "[enter your email]"}\n`
  );
  const mailtoHref = `mailto:support@oxisuretechsolutions.com?subject=${mailtoSubject}&body=${mailtoBody}`;

  return (
    <div className="bg-white rounded-2xl border border-red-200 p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-2">
        <AlertOctagon size={18} className="text-red-600" />
        <h2 className="text-base font-bold text-red-700">Danger Zone</h2>
      </div>
      <p className="text-sm text-[#475569] mb-4">
        Need to permanently delete your account and all associated tracker data? This
        action cannot be undone.
      </p>

      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-red-50 text-red-700 border border-red-200 font-bold text-sm rounded-xl hover:bg-red-100 hover:border-red-300 transition-all cursor-pointer min-h-[44px]"
        >
          Request Account Deletion
        </button>
      ) : (
        <div className="p-4 rounded-xl bg-red-50/70 border border-red-200 space-y-3">
          <p className="text-sm font-semibold text-red-900">
            Confirm permanent deletion request
          </p>
          <p className="text-xs text-red-800">
            To protect your medical supply records from accidental removal, please send a
            deletion request from your registered email. Our team completes deletions
            within 24 hours.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={mailtoHref}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold text-xs rounded-xl transition-colors min-h-[44px]"
            >
              <Mail size={15} />
              Email Support to Delete Account
            </a>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="inline-flex items-center px-4 py-2.5 bg-white border border-[#CBD5E1] text-[#475569] font-semibold text-xs rounded-xl hover:bg-[#F8FAFC] cursor-pointer min-h-[44px]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
