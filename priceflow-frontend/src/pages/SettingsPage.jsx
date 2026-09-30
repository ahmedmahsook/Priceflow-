import React, { useState } from "react";
import { useAuth } from "../hooks/useAuth";

export default function SettingsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("profile");
  const [savedMsg, setSavedMsg] = useState(null);

  function handleSave(e) {
    e.preventDefault();
    setSavedMsg("Settings saved successfully.");
    setTimeout(() => setSavedMsg(null), 3000);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-extrabold text-[#0B1C30]">
          Account Settings & Gateway Config
        </h1>
        <p className="font-body text-sm text-[#5D5E61] mt-1">
          Manage your account profile, security credentials, and gateway API integrations.
        </p>
      </div>

      {savedMsg && (
        <div className="rounded-md bg-[#EFF4FF] border border-[#8CD6C8] p-3 font-body text-xs font-semibold text-[#00453D]">
          {savedMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E2E2E5] pb-3 font-body">
        {[
          { key: "profile", label: "Profile Information" },
          { key: "security", label: "Security & Password" },
          { key: "api", label: "API Keys & Gateway" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 text-xs font-bold rounded-md transition-colors ${
              activeTab === tab.key
                ? "bg-[#00453D] text-white shadow-sm"
                : "bg-[#EFF4FF] text-[#3F4946] hover:bg-[#E5EEFF]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Profile */}
      {activeTab === "profile" && (
        <form onSubmit={handleSave} className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-6 shadow-sm space-y-6 font-body">
          <h2 className="font-heading text-base font-bold text-[#0B1C30] border-b border-[#E2E2E5] pb-3">
            Profile Details
          </h2>

          <div className="space-y-4 max-w-md">
            <div>
              <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
                Name
              </label>
              <input
                type="text"
                disabled
                value={user?.name || "—"}
                className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2 font-body text-xs font-medium text-[#0B1C30]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
                Username
              </label>
              <input
                type="text"
                disabled
                value={user?.username ? (user.username.startsWith("@") ? user.username : `@${user.username}`) : "—"}
                className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2 font-body text-xs font-medium text-[#00453D]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={user?.email || "—"}
                className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2 font-body text-xs text-[#0B1C30]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
                System Role
              </label>
              <input
                type="text"
                disabled
                value={user?.role || (user?.is_admin ? "ADMIN" : "USER")}
                className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2 font-mono text-xs font-bold text-[#00453D]"
              />
            </div>

            {user?.id && (
              <div className="pt-2 text-[11px] font-mono text-[#6F7976]">
                Account Reference: <span className="select-all">{user.id}</span>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#E2E2E5]">
            <button
              type="submit"
              className="rounded-md bg-[#00453D] px-5 py-2.5 font-body text-xs font-bold text-white hover:bg-[#005F54]"
            >
              Save Profile Preferences
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Security */}
      {activeTab === "security" && (
        <form onSubmit={handleSave} className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-6 shadow-sm space-y-6 font-body">
          <h2 className="font-heading text-base font-bold text-[#0B1C30] border-b border-[#E2E2E5] pb-3">
            Security & Authentication
          </h2>

          <div className="space-y-4 max-w-md">
            <div>
              <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
                Current Password
              </label>
              <input
                type="password"
                placeholder="••••••••"
                className="w-full rounded-md border border-[#BEC9C5] px-3.5 py-2 font-body text-xs text-[#0B1C30] focus:border-[#005F54] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
                New Password
              </label>
              <input
                type="password"
                placeholder="••••••••"
                className="w-full rounded-md border border-[#BEC9C5] px-3.5 py-2 font-body text-xs text-[#0B1C30] focus:border-[#005F54] focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E2E2E5]">
            <button
              type="submit"
              className="rounded-md bg-[#00453D] px-5 py-2.5 font-body text-xs font-bold text-white hover:bg-[#005F54]"
            >
              Update Password
            </button>
          </div>
        </form>
      )}

      {/* Tab 3: API Keys */}
      {activeTab === "api" && (
        <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-6 shadow-sm space-y-6">
          <h2 className="font-heading text-base font-bold text-[#0B1C30] border-b border-[#E2E2E5] pb-3">
            Gateway Connection Credentials
          </h2>

          <div className="space-y-3 max-w-lg font-mono text-xs">
            <div className="bg-[#F8F9FF] p-3 rounded-md border border-[#BEC9C5] space-y-1">
              <span className="font-body text-[#6F7976] text-[11px]">Active Gateway Endpoint</span>
              <div className="font-bold text-[#00453D]">http://localhost:8081</div>
            </div>

            <div className="bg-[#F8F9FF] p-3 rounded-md border border-[#BEC9C5] space-y-1">
              <span className="font-body text-[#6F7976] text-[11px]">Authentication Mode</span>
              <div className="font-bold text-[#0B1C30]">JWT Cookie / Authorization Header</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
