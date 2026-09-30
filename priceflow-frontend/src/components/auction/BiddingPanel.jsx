import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { placeBid, cancelBid } from "../../api/auctions";
import { useAuth } from "../../hooks/useAuth";
import {
  ClockIcon,
  ShieldCheckIcon,
  AlertCircleIcon,
  ArrowRightIcon,
  TrophyIcon,
  LockIcon,
  CreditCardIcon,
} from "../ui/icons";
import { formatCurrency } from "../../utils/formatters";

export default function BiddingPanel({
  auction,
  topBid,
  order,
  isWinner,
  result,
  wallet,
  countdown,
  startsCountdown,
  onBidSuccess,
}) {
  const { user } = useAuth();

  const currentTopAmount = topBid?.amount != null ? Number(topBid.amount) : 0;
  const startingPrice = auction?.starting_price ? Number(auction.starting_price) : 0;
  const effectiveCurrentPrice = currentTopAmount > 0 ? currentTopAmount : startingPrice;

  // Real backend rule: bid must be strictly greater than current top bid, or at least starting price
  const minNextBid =
    currentTopAmount > 0 ? currentTopAmount + 1 : startingPrice > 0 ? startingPrice : 1;

  const [bidAmount, setBidAmount] = useState(String(minNextBid));
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Keep input in sync when minNextBid changes
  useEffect(() => {
    setBidAmount(String(minNextBid));
  }, [minNextBid]);

  const isAuctionOpen = auction?.status === "OPEN";
  const isScheduled = auction?.status === "SCHEDULED";
  const isClosed = auction?.status === "CLOSED" || auction?.status === "MATCHED";

  const currentUserId = String(user?.id || user?.user_id || "");
  const isSeller = Boolean(user && auction?.seller_id && String(auction.seller_id) === currentUserId);
  const isUserTopBidder = Boolean(
    user && topBid && String(topBid.bidder_id) === currentUserId
  );

  const availableBalance = wallet?.available_balance != null ? Number(wallet.available_balance) : 0;

  async function handlePlaceBid(amountToSubmit) {
    setError(null);
    setSuccessMsg(null);

    if (!user) {
      setError("Please sign in to place a bid.");
      return;
    }

    if (isSeller) {
      setError("You can't bid on your own auction.");
      return;
    }

    const numVal = Math.floor(Number(amountToSubmit));
    if (!numVal || numVal <= 0) {
      setError("Please enter a valid bid amount.");
      return;
    }

    if (numVal < minNextBid) {
      setError(`Minimum bid required is ${formatCurrency(minNextBid)}.`);
      return;
    }

    if (wallet && availableBalance < numVal) {
      setError(`Insufficient wallet balance (${formatCurrency(availableBalance)}) for a bid of ${formatCurrency(numVal)}.`);
      return;
    }

    setSubmitting(true);
    try {
      await placeBid(auction.id, numVal);
      setSuccessMsg(`Bid of ${formatCurrency(numVal)} placed successfully.`);
      if (onBidSuccess) onBidSuccess();
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        "Failed to place bid. Please check your wallet balance and try again.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelTopBid() {
    if (!topBid?.id || !user) return;
    setError(null);
    setSuccessMsg(null);
    setCancelling(true);
    try {
      await cancelBid(auction.id, topBid.id);
      setSuccessMsg("Your top bid has been cancelled successfully.");
      if (onBidSuccess) onBidSuccess();
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to cancel bid.");
    } finally {
      setCancelling(false);
    }
  }

  // 1. WINNER STATE (User won auction and order exists)
  if (isWinner && order) {
    const winAmount = order.amount != null ? order.amount : result?.winning_bid_amount || currentTopAmount;
    return (
      <div className="rounded-xl border border-[#8CD6C8] bg-gradient-to-b from-[#E6F7F2] to-white p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-3 border-b border-[#C6E4DF] pb-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#00453D] text-white">
            <TrophyIcon width={22} height={22} className="text-[#8CD6C8]" />
          </div>
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#005F54] bg-white border border-[#C6E4DF] px-2 py-0.5 rounded">
              AUCTION COMPLETED · YOU WON
            </span>
            <h2 className="font-heading text-lg font-bold text-[#0B1C30] mt-1">
              You Won This Auction!
            </h2>
          </div>
        </div>

        <div className="space-y-3 font-body text-xs">
          <div className="flex items-center justify-between bg-white p-3.5 rounded-lg border border-[#C6E4DF]">
            <span className="font-mono text-[11px] font-bold text-[#64748B] uppercase">
              Winning Bid
            </span>
            <span className="font-mono text-xl font-extrabold text-[#00453D]">
              {formatCurrency(winAmount)}
            </span>
          </div>

          <div className="flex items-center justify-between bg-white p-3.5 rounded-lg border border-[#C6E4DF]">
            <span className="font-mono text-[10px] font-bold text-[#64748B] uppercase block">
              ORDER STATUS
            </span>
            <span className="font-mono text-xs font-bold text-[#005F54]">
              {order.status || "CONFIRMED"}
            </span>
          </div>
        </div>

        <Link
          to={`/orders/${order.order_id || order.id}`}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#00453D] py-3 text-xs font-bold text-white shadow-xs hover:bg-[#005F54] transition-all"
        >
          <span>View Order</span>
          <ArrowRightIcon width={14} height={14} />
        </Link>
      </div>
    );
  }

  // 2. CLOSED STATE (Non-winner or visitor)
  if (isClosed && !isWinner) {
    const finalPrice = result?.winning_bid_amount || result?.price || currentTopAmount || startingPrice;
    return (
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
          <div className="flex items-center gap-2">
            <LockIcon width={16} height={16} className="text-[#64748B]" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              AUCTION CLOSED
            </span>
          </div>
          <span className="rounded bg-[#F1F5F9] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#64748B]">
            CONCLUDED
          </span>
        </div>

        <div className="bg-[#F8FAFC] p-4 rounded-lg border border-[#E2E8F0] space-y-2">
          <span className="font-mono text-[10px] font-bold uppercase text-[#64748B]">
            FINAL WINNING BID
          </span>
          <div className="font-mono text-2xl font-bold text-[#0B1C30]">
            {formatCurrency(finalPrice)}
          </div>
          <p className="text-xs text-[#64748B] font-body pt-1">
            Bidding has concluded for this listing.
          </p>
        </div>
      </div>
    );
  }

  // 3. SCHEDULED STATE
  if (isScheduled) {
    return (
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#92400E] flex items-center gap-1.5">
            <ClockIcon width={14} height={14} />
            UPCOMING
          </span>
          <span className="rounded bg-[#FEF3C7] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#92400E]">
            SCHEDULED
          </span>
        </div>

        <div className="bg-[#F8FAFC] p-4 rounded-lg border border-[#E2E8F0] space-y-2">
          <span className="font-mono text-[10px] font-bold uppercase text-[#64748B]">
            STARTING PRICE
          </span>
          <div className="font-mono text-2xl font-bold text-[#0B1C30]">
            {formatCurrency(startingPrice)}
          </div>
          <div className="text-xs text-[#64748B] font-body pt-1">
            Starts in <strong className="text-[#0B1C30] font-mono">{startsCountdown?.label || "—"}</strong>
          </div>
          <p className="text-xs text-[#64748B] font-body">
            Bidding hasn't started yet.
          </p>
        </div>

        {user && (
          <div className="flex items-center justify-between text-xs font-mono text-[#64748B] pt-1">
            <span>Wallet available:</span>
            <span className="font-bold text-[#0B1C30]">{formatCurrency(availableBalance)}</span>
          </div>
        )}
      </div>
    );
  }

  // 4. SELLER VIEWING OWN AUCTION
  if (isSeller) {
    return (
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#005F54]">
            LIVE AUCTION
          </span>
          <span className="font-mono text-[10px] text-[#64748B]">
            YOUR LISTING
          </span>
        </div>

        <div className="space-y-4">
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              CURRENT HIGHEST BID
            </span>
            <div className="font-mono text-3xl font-extrabold text-[#0B1C30] mt-1">
              {formatCurrency(effectiveCurrentPrice)}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-b border-[#F1F5F9] py-3 text-xs font-mono">
            <span className="text-[#64748B]">Ends in</span>
            <span className="font-bold text-[#0B1C30]">
              {countdown?.isPast ? "Closing…" : (countdown?.digitalLabel || countdown?.label || "—")}
            </span>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-center">
            <p className="text-xs font-semibold text-[#64748B]">
              You can't bid on your own auction.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 5. LIVE AUCTION BIDDING PANEL
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#005F54] flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#005F54] animate-pulse"></span>
          LIVE AUCTION
        </span>
        <span className="font-mono text-[10px] text-[#64748B]">
          {currentTopAmount > 0 ? "Bids Active" : "No Bids Yet"}
        </span>
      </div>

      {/* Current Highest Bid */}
      <div>
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
          CURRENT HIGHEST BID
        </span>
        <div className="font-mono text-3xl sm:text-[36px] font-extrabold text-[#0B1C30] tracking-tight mt-1">
          {formatCurrency(effectiveCurrentPrice)}
        </div>
      </div>

      {/* Minimum Next Bid & Countdown */}
      <div className="grid grid-cols-2 gap-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3">
        <div>
          <span className="block font-mono text-[10px] font-bold uppercase text-[#64748B]">
            MINIMUM NEXT BID
          </span>
          <span className="font-mono text-sm font-bold text-[#005F54] mt-0.5 block">
            {formatCurrency(minNextBid)}
          </span>
        </div>
        <div>
          <span className="block font-mono text-[10px] font-bold uppercase text-[#64748B]">
            ENDS IN
          </span>
          <span className="font-mono text-sm font-bold text-[#0B1C30] mt-0.5 block">
            {countdown?.isPast ? "Closing…" : (countdown?.digitalLabel || countdown?.label || "—")}
          </span>
        </div>
      </div>

      {/* Feedback Messages */}
      {error && (
        <div className="flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-[#BA1A1A]">
          <AlertCircleIcon width={15} height={15} className="mt-0.5 shrink-0 text-[#BA1A1A]" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-lg bg-[#E6F7F2] border border-[#8CD6C8] p-3 text-xs text-[#005F54]">
          <ShieldCheckIcon width={15} height={15} className="mt-0.5 shrink-0 text-[#005F54]" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Top Bidder Notice & Cancel Action */}
      {isUserTopBidder ? (
        <div className="rounded-lg bg-[#E6F7F2] border border-[#8CD6C8] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#005F54]">
            <ShieldCheckIcon width={16} height={16} />
            <span>You currently have the highest bid.</span>
          </div>
          <button
            type="button"
            onClick={handleCancelTopBid}
            disabled={cancelling}
            className="w-full rounded-md border border-[#BA1A1A] bg-white py-2 text-xs font-bold text-[#BA1A1A] hover:bg-rose-50 transition-colors disabled:opacity-50"
          >
            {cancelling ? "Cancelling Bid…" : "Cancel Bid"}
          </button>
        </div>
      ) : (
        /* Standard Manual Bidding Form */
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handlePlaceBid(bidAmount);
          }}
          className="space-y-4"
        >
          {/* Quick Min Bid Button */}
          <button
            type="button"
            onClick={() => handlePlaceBid(minNextBid)}
            disabled={submitting}
            className="flex w-full items-center justify-between rounded-lg bg-[#00453D] px-4 py-3 text-white shadow-xs hover:bg-[#005F54] transition-all disabled:opacity-50"
          >
            <span className="font-body text-xs font-bold">
              {submitting ? "Placing Bid…" : `Bid ${formatCurrency(minNextBid)}`}
            </span>
            <ArrowRightIcon width={14} height={14} />
          </button>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-[#E2E8F0] w-full"></div>
            <span className="bg-white px-2 text-[11px] font-mono text-[#94A3B8] uppercase absolute">
              or enter amount
            </span>
          </div>

          {/* Your Bid Input */}
          <div className="space-y-1.5">
            <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              YOUR BID
            </label>
            <div className="relative flex items-center rounded-lg border border-[#E2E8F0] bg-white focus-within:border-[#00453D] focus-within:ring-1 focus-within:ring-[#00453D]">
              <span className="pl-3.5 font-mono text-sm font-bold text-[#64748B]">₹</span>
              <input
                type="number"
                step="1"
                min={minNextBid}
                value={bidAmount}
                onChange={(e) => setBidAmount(e.target.value)}
                disabled={submitting}
                placeholder={String(minNextBid)}
                className="w-full py-2.5 pl-1 pr-3.5 font-mono text-base font-bold text-[#0B1C30] focus:outline-none disabled:bg-slate-50"
              />
            </div>
          </div>

          {/* Place Custom Bid Button */}
          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#DCE9FF] py-3 text-xs font-bold text-[#00453D] hover:bg-[#C9DEFF] transition-all disabled:opacity-50"
          >
            <span>{submitting ? "Placing Bid…" : "Place Bid"}</span>
            <ArrowRightIcon width={14} height={14} />
          </button>
        </form>
      )}

      {/* Truthful Wallet Balance & Held Disclaimer */}
      <div className="pt-2 border-t border-[#F1F5F9] space-y-2">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-[#64748B] flex items-center gap-1.5">
            <CreditCardIcon width={13} height={13} />
            Wallet available:
          </span>
          <span className="font-bold text-[#0B1C30]">
            {user ? formatCurrency(availableBalance) : "—"}
          </span>
        </div>
        <p className="text-[11px] text-center text-[#94A3B8] font-body">
          Your bid amount is temporarily held from your wallet.
        </p>
      </div>
    </div>
  );
}
