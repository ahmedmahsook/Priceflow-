import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { AlertCircleIcon } from "../components/ui/icons";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (!email || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login(email, password);
      if (loggedInUser?.is_admin === true) {
        navigate("/admin");
      } else {
        navigate("/");
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Invalid credentials or user does not exist.";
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
            Sign in to PriceFlow
          </h1>
          <p className="font-body text-xs text-[#5D5E61]">
            Access your active bids, watchlist, and gateway dashboard.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-md bg-rose-50 border border-[#BEC9C5] p-3 font-body text-xs text-[#BA1A1A]">
            <AlertCircleIcon className="mt-0.5 shrink-0 text-[#BA1A1A]" width={16} height={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 font-body">
          <div>
            <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              disabled={submitting}
              className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2.5 font-body text-xs text-[#0B1C30] focus:border-[#005F54] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[#0B1C30]">
                Password
              </label>
            </div>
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

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-[#00453D] py-3 font-body text-xs font-bold text-white shadow-sm hover:bg-[#005F54] transition-all disabled:opacity-50"
          >
            {submitting ? "Signing In…" : "Sign In to Gateway"}
          </button>
        </form>

        <div className="text-center font-body text-xs text-[#5D5E61] pt-2 border-t border-[#E2E2E5]">
          Don't have an account?{" "}
          <Link to="/signup" className="font-bold text-[#005F54] hover:underline">
            Create an Account
          </Link>
        </div>
      </div>
    </div>
  );
}
