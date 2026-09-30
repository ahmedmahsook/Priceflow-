import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { signup } from "../api/auth";
import { AlertCircleIcon, ShieldCheckIcon } from "../components/ui/icons";

export default function SignupPage() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!name.trim() || !username.trim() || !email || !password) {
      setError("Please fill in all required fields.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!agreeTerms) {
      setError("You must agree to the platform terms.");
      return;
    }

    const cleanUsername = username.trim().startsWith("@")
      ? username.trim()
      : `@${username.trim()}`;

    setSubmitting(true);
    try {
      await signup(email, password, {
        name: name.trim(),
        username: cleanUsername,
      });
      setSuccessMsg("Account created successfully! Redirecting to sign in…");
      setTimeout(() => {
        navigate("/login");
      }, 1500);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Failed to register account. Email may already be in use.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-lg border border-[#BEC9C5] bg-[#FFFFFF] p-8 shadow-lg space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-md bg-[#00453D] text-white font-heading font-extrabold text-2xl shadow-sm">
            P
          </div>
          <h1 className="font-heading text-2xl font-extrabold text-[#0B1C30]">
            Create an Account
          </h1>
          <p className="font-body text-xs text-[#5D5E61]">
            Join PriceFlow to participate in live auctions and order matching.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-md bg-rose-50 border border-[#BEC9C5] p-3 font-body text-xs text-[#BA1A1A]">
            <AlertCircleIcon className="mt-0.5 shrink-0 text-[#BA1A1A]" width={16} height={16} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-start gap-2 rounded-md bg-[#EFF4FF] border border-[#8CD6C8] p-3 font-body text-xs text-[#00453D]">
            <ShieldCheckIcon className="mt-0.5 shrink-0 text-[#00453D]" width={16} height={16} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 font-body">
          <div>
            <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
              Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ahmed Mahsook"
              disabled={submitting}
              className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2.5 font-body text-xs text-[#0B1C30] focus:border-[#005F54] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
              Username
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="@ahmed"
              disabled={submitting}
              className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2.5 font-body text-xs text-[#0B1C30] focus:border-[#005F54] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ahmed@example.com"
              disabled={submitting}
              className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2.5 font-body text-xs text-[#0B1C30] focus:border-[#005F54] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              disabled={submitting}
              className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2.5 font-body text-xs text-[#0B1C30] focus:border-[#005F54] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
              Confirm Password
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              disabled={submitting}
              className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2.5 font-body text-xs text-[#0B1C30] focus:border-[#005F54] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="terms"
              checked={agreeTerms}
              onChange={(e) => setAgreeTerms(e.target.checked)}
              className="rounded border-[#BEC9C5] text-[#00453D] focus:ring-[#005F54]"
            />
            <label htmlFor="terms" className="font-body text-[11px] text-[#5D5E61]">
              I agree to the PriceFlow Terms of Service and Privacy Policy
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-[#00453D] py-3 font-body text-xs font-bold text-white shadow-sm hover:bg-[#005F54] transition-all disabled:opacity-50"
          >
            {submitting ? "Creating Account…" : "Create Account"}
          </button>
        </form>

        <div className="text-center font-body text-xs text-[#5D5E61] pt-2 border-t border-[#E2E2E5]">
          Already have an account?{" "}
          <Link to="/login" className="font-bold text-[#005F54] hover:underline">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}

