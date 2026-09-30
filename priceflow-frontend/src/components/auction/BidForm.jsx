import React, { useState } from "react";
import { Link } from "react-router-dom";
import { placeBid, cancelBid } from "../../api/auctions";
import { useAuth } from "../../hooks/useAuth";
import { ShieldCheckIcon, AlertCircleIcon, ArrowRightIcon, TrophyIcon } from "../ui/icons";
import { formatCurrency } from "../../utils/formatters";

export default function BidForm({ auction, topBid, order, isWinner, onBidSuccess }) {
  const { user } = useAuth();
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const currentTopAmount = topBid?.amount ? Number(topBid.amount) : 0;
  const minNextBid = currentTopAmount > 0 ? currentTopAmount + 1 : 1;

  function handlePresetClick(increment) {
    const base = currentTopAmount > 0 ? currentTopAmount : 10;
    setAmount(String(base + increment));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const val = Number(amount);
    if (!val || val <= 0) {
      setError("Please enter a valid bid amount.");
      return;
    }

    if (currentTopAmount > 0 && val <= currentTopAmount) {
      setError(`Bid amount must be greater than current top bid (${formatCurrency(currentTopAmount)}).`);
      return;
    }

    setSubmitting(true);
    try {
      await placeBid(auction.id, val);
      setSuccessMsg(`Successfully placed bid of ${formatCurrency(val)}!`);
      setAmount("");
      if (onBidSuccess) onBidSuccess();
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Failed to place bid. Ensure you are signed in.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelTopBid() {
    if (!topBid?.id) return;
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await cancelBid(auction.id, topBid.id);
      setSuccessMsg("Top bid cancelled successfully.");
      if (onBidSuccess) onBidSuccess();
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to cancel bid.");
    } finally {
      setSubmitting(false);
    }
  }

  const isAuctionOpen = auction?.status === "OPEN";
  const isUserTopBidder = user && topBid && topBid.bidder_id === user.id;

  return (
    <div className="rounded-lg border border-[#BEC9C5] bg-[#FFFFFF] p-6 shadow-sm space-y-6">
      {/* Top Header info */}
      <div className="border-b border-[#E2E2E5] pb-4">
        <span className="font-body text-xs font-semibold text-[#6F7976] uppercase tracking-wider">
          {isWinner ? "Winning Bid" : "Current Top Bid"}
        </span>
        <div className="flex items-baseline justify-between mt-1">
          <span className="font-mono text-3xl font-bold text-[#0B1C30]">
            {isWinner && order?.amount != null
              ? formatCurrency(order.amount)
              : currentTopAmount > 0
              ? formatCurrency(currentTopAmount)
              : "No Bids Yet"}
          </span>
          {!isWinner && currentTopAmount > 0 && isAuctionOpen && (
            <span className="font-mono text-xs text-[#5D5E61]">
              Min Next: <strong className="text-[#0B1C30]">{formatCurrency(minNextBid)}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Messages */}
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

      {/* Winner Action or Bidding Form or Closed State */}
      {isWinner && order ? (
        <div className="space-y-4 font-body">
          <div className="rounded-xl bg-[#EBF7F5] border border-[#C6E4DF] p-4 text-xs space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-[#00453D] text-sm">
              <TrophyIcon width={16} height={16} className="text-[#005F54]" />
              <span>Congratulations!</span>
            </div>
            <p className="text-[#3F4946] leading-relaxed">
              Your account won this auction. Proceed to your order to confirm delivery details.
            </p>
          </div>

          <Link
            to={`/orders/${order.order_id || order.id}`}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00453D] py-3 text-xs font-bold text-white shadow-xs hover:bg-[#005F54] transition-colors"
          >
            <span>View Order</span>
            <ArrowRightIcon width={14} height={14} />
          </Link>
        </div>
      ) : isAuctionOpen ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block font-body text-xs font-semibold text-[#0B1C30] mb-1.5">
              Your Bid Amount (₹)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-sm text-[#6F7976]">
                ₹
              </span>
              <input
                type="number"
                step="0.01"
                min={minNextBid}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={currentTopAmount > 0 ? String(minNextBid) : "100.00"}
                disabled={submitting}
                className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] pl-8 pr-4 py-2.5 font-mono text-base font-bold text-[#0B1C30] focus:border-[#005F54] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Quick Increment Buttons */}
          <div>
            <span className="block font-body text-[11px] font-medium text-[#6F7976] mb-1.5">
              Quick Increment:
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {[10, 50, 100, 250].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() => handlePresetClick(inc)}
                  disabled={submitting}
                  className="rounded-md border border-[#BEC9C5] bg-[#F8F9FF] py-1.5 font-mono text-xs font-semibold text-[#0B1C30] hover:bg-[#00453D] hover:text-white transition-colors"
                >
                  +₹{inc}
                </button>
              ))}
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-[#00453D] py-3 font-body text-sm font-semibold text-white shadow-sm hover:bg-[#005F54] transition-all disabled:opacity-50"
          >
            {submitting ? "Submitting Bid…" : "Place Bid Now"}
          </button>

          {isUserTopBidder && (
            <div className="pt-2 border-t border-[#E2E2E5] flex items-center justify-between">
              <span className="font-body text-xs text-[#00453D] font-semibold flex items-center gap-1">
                <ShieldCheckIcon width={14} height={14} /> You hold the top bid
              </span>
              <button
                type="button"
                onClick={handleCancelTopBid}
                disabled={submitting}
                className="font-body text-xs text-[#BA1A1A] underline hover:text-[#93000A]"
              >
                Cancel Bid
              </button>
            </div>
          )}
        </form>
      ) : (
        <div className="rounded-md bg-[#EFF4FF] p-4 text-center font-body text-xs text-[#5D5E61] font-medium">
          {auction?.status === "SCHEDULED"
            ? "Bidding for this auction has not started yet."
            : "Bidding for this auction is closed."}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-center gap-1.5 font-body text-[11px] text-[#6F7976] pt-2 border-t border-[#E2E2E5]">
        <ShieldCheckIcon width={14} height={14} className="text-[#00453D]" />
        Protected by Gateway Order Matching Engine
      </div>
    </div>
  );
}
