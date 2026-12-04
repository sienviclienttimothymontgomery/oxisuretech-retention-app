"use client";

import React, { useState } from "react";
import { Edit3, Lock, Check, Loader2 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

interface AccountSecurityPanelProps {
  initialDisplayName: string;
  email: string;
}

export default function AccountSecurityPanel({
  initialDisplayName,
  email,
}: AccountSecurityPanelProps) {
  const supabase = createClient();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [editingProfile, setEditingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const [nameInput, setNameInput] = useState(initialDisplayName);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    setSaving(true);
    setFeedback(null);

    const { data: updatedAuth, error } = await supabase.auth.updateUser({
      data: { full_name: trimmed },
    });

    if (!error && updatedAuth.user) {
      await supabase
        .from("profiles")
        .update({ full_name: trimmed, updated_at: new Date().toISOString() })
        .eq("id", updatedAuth.user.id);
    }

    setSaving(false);
    if (error) {
      setFeedback({ type: "error", text: error.message });
    } else {
      setDisplayName(trimmed);
      setEditingProfile(false);
      setFeedback({ type: "success", text: "Display name updated." });
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (newPassword.length < 6) {
      setFeedback({ type: "error", text: "Password must be at least 6 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: "error", text: "Passwords do not match." });
      return;
    }

    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSaving(false);

    if (error) {
      setFeedback({ type: "error", text: error.message });
    } else {
      setNewPassword("");
      setConfirmPassword("");
      setChangingPassword(false);
      setFeedback({ type: "success", text: "Password updated successfully." });
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm">
      <h2 className="text-base font-bold text-[#0F172A] mb-5">Account</h2>

      <div className="flex items-center gap-4 mb-5">
        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#1B365D] to-[#2A4A7F] flex items-center justify-center shrink-0 shadow-sm">
          <span className="text-xl font-bold text-white leading-none">
            {(displayName[0] || "U").toUpperCase()}
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-base font-bold text-[#0F172A] truncate">{displayName}</p>
          <p className="text-xs text-[#64748B] truncate">{email}</p>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`mb-4 p-3 rounded-xl text-xs font-semibold border ${
            feedback.type === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="space-y-3">
        {/* Edit Profile */}
        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] overflow-hidden">
          <button
            type="button"
            onClick={() => {
              setEditingProfile(!editingProfile);
              setChangingPassword(false);
              setFeedback(null);
            }}
            aria-expanded={editingProfile}
            className="w-full flex items-center justify-between p-3.5 hover:bg-[#F1F5F9] transition-all text-left cursor-pointer min-h-[48px]"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-white shadow-sm flex items-center justify-center shrink-0">
                <Edit3 size={14} className="text-[#475569]" />
              </div>
              <span className="text-sm font-semibold text-[#0F172A]">
                Edit Display Name
              </span>
            </div>
            <span className="text-xs font-semibold text-[#0284C7]">
              {editingProfile ? "Cancel" : "Edit"}
            </span>
          </button>

          {editingProfile && (
            <form onSubmit={handleSaveName} className="p-4 pt-2 border-t border-[#E2E8F0] space-y-3 bg-white">
              <label htmlFor="settings-display-name" className="block text-xs font-semibold text-[#475569]">
                Full name
              </label>
              <input
                id="settings-display-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#0F172A]"
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B365D] hover:bg-[#2A4A7F] text-white text-xs font-semibold cursor-pointer min-h-[40px] disabled:opacity-60"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                Save Name
              </button>
            </form>
          )}
        </div>

        {/* Change Password */}
        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] overflow-hidden">
          <button
            type="button"
            onClick={() => {
              setChangingPassword(!changingPassword);
              setEditingProfile(false);
              setFeedback(null);
            }}
            aria-expanded={changingPassword}
            className="w-full flex items-center justify-between p-3.5 hover:bg-[#F1F5F9] transition-all text-left cursor-pointer min-h-[48px]"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-white shadow-sm flex items-center justify-center shrink-0">
                <Lock size={14} className="text-[#475569]" />
              </div>
              <span className="text-sm font-semibold text-[#0F172A]">
                Change Password
              </span>
            </div>
            <span className="text-xs font-semibold text-[#0284C7]">
              {changingPassword ? "Cancel" : "Update"}
            </span>
          </button>

          {changingPassword && (
            <form onSubmit={handleSavePassword} className="p-4 pt-2 border-t border-[#E2E8F0] space-y-3 bg-white">
              <div>
                <label htmlFor="settings-new-pw" className="block text-xs font-semibold text-[#475569] mb-1">
                  New password
                </label>
                <input
                  id="settings-new-pw"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#0F172A]"
                />
              </div>
              <div>
                <label htmlFor="settings-confirm-pw" className="block text-xs font-semibold text-[#475569] mb-1">
                  Confirm new password
                </label>
                <input
                  id="settings-confirm-pw"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#0F172A]"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B365D] hover:bg-[#2A4A7F] text-white text-xs font-semibold cursor-pointer min-h-[40px] disabled:opacity-60"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                Update Password
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
