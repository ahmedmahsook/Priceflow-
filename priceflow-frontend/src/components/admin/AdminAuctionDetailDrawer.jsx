import React, { useState, useEffect, useCallback } from "react";
import {
  ClockIcon,
  ShieldCheckIcon,
  LockIcon,
  UserIcon,
  ExternalLinkIcon,
  AlertTriangleIcon,
  TrendingUpIcon,
  PackageIcon,
} from "../ui/icons";
import { formatCurrency, formatDate, shortId, toDate } from "../../utils/formatters";
import {
  getAdminAuction,
  getAdminAuctionBids,
  getAdminAuctionTimeline,
  getAdminAuctionOrder,
  getAdminAuctionEscrow,
  cancelAdminAuction,
} from "../../api/auctions";
import { mapAuctionStatus, formatAuctionTimeline } from "./AdminAuctionsView";

export default function AdminAuctionDetailDrawer({
  auctionId,
  summaryAuction,
  isOpen,
  onClose,
  onAuctionCancelled,
  onNavigateOrder,
  onNavigateEscrow,
  onNavigateSeller,
}) {
  // Main data states
  const [auctionDetails, setAuctionDetails] = useState(null);
  const [bids, setBids] = useState([]);
  const [timelineEvents, setTimelineEvents] = useState([]);
  const [order, setOrder] = useState(null);
  const [escrow, setEscrow] = useState(null);

  // Loading & error states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [actionMsg, setActionMsg] = useState(null);
  const [imgErr, setImgErr] = useState(false);

  // Cancel confirmation modal state
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(null);

  // Fetch all auction details across endpoints in parallel
  const loadAuctionData = useCallback(async (id) => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setActionMsg(null);

    try {
      const [aucRes, bidsRes, timelineRes, orderRes, escrowRes] = await Promise.allSettled([
        getAdminAuction(id),
        getAdminAuctionBids(id),
        getAdminAuctionTimeline(id),
        getAdminAuctionOrder(id),
        getAdminAuctionEscrow(id),
      ]);

      // 1. Core Auction Details
      if (aucRes.status === "fulfilled" && aucRes.value?.data) {
        setAuctionDetails(aucRes.value.data);
      } else if (aucRes.status === "rejected") {
        setError(aucRes.reason?.response?.data?.error || "Failed to load auction details from backend.");
      }

      // 2. Bids
      if (bidsRes.status === "fulfilled" && bidsRes.value?.data) {
        const bidsData = bidsRes.value.data;
        if (Array.isArray(bidsData)) {
          setBids(bidsData);
        } else if (Array.isArray(bidsData.bids)) {
          setBids(bidsData.bids);
        } else {
          setBids([]);
        }
      } else {
        // Check if active_bids was returned in aucRes as fallback
        if (aucRes.status === "fulfilled" && Array.isArray(aucRes.value?.data?.active_bids)) {
          setBids(aucRes.value.data.active_bids);
        } else {
          setBids([]);
        }
      }

      // 3. Timeline
      if (timelineRes.status === "fulfilled" && timelineRes.value?.data) {
        const tData = timelineRes.value.data;
        if (Array.isArray(tData)) {
          setTimelineEvents(tData);
        } else if (Array.isArray(tData.events)) {
          setTimelineEvents(tData.events);
        } else {
          setTimelineEvents([]);
        }
      } else {
        if (aucRes.status === "fulfilled" && Array.isArray(aucRes.value?.data?.events)) {
          setTimelineEvents(aucRes.value.data.events);
        } else {
          setTimelineEvents([]);
        }
      }

      // 4. Order (404 is a valid lifecycle state before match/order creation)
      if (orderRes.status === "fulfilled" && orderRes.value?.data && !orderRes.value.data.error) {
        setOrder(orderRes.value.data);
      } else {
        setOrder(null);
      }

      // 5. Escrow (404 is a valid lifecycle state before escrow creation)
      if (escrowRes.status === "fulfilled" && escrowRes.value?.data && !escrowRes.value.data.error) {
        setEscrow(escrowRes.value.data);
      } else {
        setEscrow(null);
      }
    } catch (err) {
      console.error("Error loading auction drawer data:", err);
      setError("An unexpected error occurred while fetching auction information.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && auctionId) {
      loadAuctionData(auctionId);
      setImgErr(false);
      setShowCancelModal(false);
      setCancelError(null);
    } else {
      setAuctionDetails(null);
      setBids([]);
      setTimelineEvents([]);
      setOrder(null);
      setEscrow(null);
      setError(null);
      setActionMsg(null);
    }
  }, [isOpen, auctionId, loadAuctionData]);

  // Handle Cancel Auction
  const handleConfirmCancel = async () => {
    if (!auctionId) return;
    setCancelling(true);
    setCancelError(null);

    try {
      await cancelAdminAuction(auctionId);
      setShowCancelModal(false);
      setActionMsg({ type: "success", text: `Auction #${shortId(auctionId)} cancelled successfully.` });
      // Reload drawer details to reflect CANCELLED status
      loadAuctionData(auctionId);
      if (onAuctionCancelled) {
        onAuctionCancelled(auctionId);
      }
    } catch (err) {
      console.error("Failed to cancel auction:", err);
      setCancelError(err?.response?.data?.error || "Failed to cancel auction on backend.");
    } finally {
      setCancelling(false);
    }
  };

  if (!isOpen || !auctionId) return null;

  // Unify auction object from API response or summary prop
  const currentAuction = auctionDetails?.auction || summaryAuction || {};
  const currentMatch = auctionDetails?.match || null;

  const mappedStatus = mapAuctionStatus(currentAuction);
  const isLive = mappedStatus.key === "LIVE";
  const isEndingSoon = mappedStatus.key === "ENDING SOON";
  const isCompleted = mappedStatus.key === "COMPLETED";
  const isUpcoming = mappedStatus.key === "UPCOMING";
  const isCancelled = mappedStatus.key === "CANCELLED";

  const timelineText = formatAuctionTimeline(currentAuction);

  // Derive starting price & bids info
 const startingPrice = Number(currentAuction.starting_price || 0) / 100;
 
  // Highest bid calculation from real bids or top bid
  const sortedBids = [...bids].sort((a, b) => {
    const pA = Number(a.price || a.amount || 0);
    const pB = Number(b.price || b.amount || 0);
    return pB - pA;
  });
  const highestBid = sortedBids.length > 0 ? sortedBids[0] : null;
  const highestBidAmount = highestBid ? Number(highestBid.price || highestBid.amount || 0) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ========================================================================= */}
        {/* DRAWER HEADER */}
        {/* ========================================================================= */}
        <div className="px-6 py-4 border-b border-[#E2E2E5] bg-[#F8F9FF] flex items-center justify-between">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-mono text-sm font-bold text-[#00453D]">
              #{shortId(auctionId, 8)}
            </span>

            {/* Status Badge */}
            {isLive && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00453D] animate-pulse"></span>
                LIVE
              </span>
            )}
            {isEndingSoon && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded font-mono text-[10px] font-bold bg-[#2B3B4C] text-white">
                ENDING SOON
              </span>
            )}
            {isCompleted && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded font-mono text-[10px] font-bold bg-[#F0F5FA] text-[#1E40AF] border border-[#D0E2FF]">
                COMPLETED
              </span>
            )}
            {isUpcoming && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded font-mono text-[10px] font-bold bg-[#E8F1FF] text-[#1E40AF]">
                UPCOMING
              </span>
            )}
            {isCancelled && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded font-mono text-[10px] font-bold bg-[#FDF2F2] text-[#BA1A1A] border border-[#F8B4B4]">
                CANCELLED
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] text-[#6F7976] hidden sm:inline">
              Created: {formatDate(currentAuction.created_at)}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#5D5E61] hover:bg-[#E2E2E5] hover:text-[#0B1C30] transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* NOTIFICATIONS & ALERTS */}
        {/* ========================================================================= */}
        {actionMsg && (
          <div
            className={`px-6 py-2.5 font-body text-xs font-semibold flex items-center justify-between ${
              actionMsg.type === "success"
                ? "bg-[#EBF7F5] text-[#00453D] border-b border-[#C6E4DF]"
                : "bg-[#FDF2F2] text-[#BA1A1A] border-b border-[#F8B4B4]"
            }`}
          >
            <span>{actionMsg.text}</span>
            <button type="button" onClick={() => setActionMsg(null)} className="font-bold ml-2">
              ✕
            </button>
          </div>
        )}

        {error && (
          <div className="px-6 py-3 bg-[#FDF2F2] border-b border-[#F8B4B4] text-[#BA1A1A] text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangleIcon width={14} height={14} className="shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => loadAuctionData(auctionId)}
              className="px-2 py-1 bg-white border border-[#F8B4B4] rounded text-[10px] font-bold"
            >
              Retry
            </button>
          </div>
        )}

        {/* ========================================================================= */}
        {/* DRAWER BODY (SCROLLABLE) */}
        {/* ========================================================================= */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs text-[#3F4946]">
          {loading && !currentAuction.title && (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-center">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#00453D] border-t-transparent"></div>
              <p className="font-bold text-xs text-[#0B1C30]">Loading auction details from gateway...</p>
            </div>
          )}

          {/* AUCTION SUMMARY CARD */}
          <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 shadow-xs space-y-4">
            <div className="flex items-start gap-3.5">
              {/* Product Thumbnail */}
              <div className="h-16 w-16 shrink-0 rounded-lg overflow-hidden bg-[#E2E8F0] border border-[#E2E2E5] flex items-center justify-center">
                {currentAuction.image_url && !imgErr ? (
                  <img
                    src={currentAuction.image_url}
                    alt={currentAuction.title || "Product"}
                    onError={() => setImgErr(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-2xl">📦</span>
                )}
              </div>

              <div className="flex-1">
                <span className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider block">
                  AUCTION ID: {currentAuction.id || auctionId}
                </span>
                <h3 className="font-heading text-sm font-bold text-[#0B1C30] leading-snug">
                  {currentAuction.title || "Untitled Auction Lot"}
                </h3>
                {currentAuction.description && (
                  <p className="font-body text-xs text-[#5D5E61] mt-1 line-clamp-2">
                    {currentAuction.description}
                  </p>
                )}
                <div className="flex items-center gap-2 mt-1.5 text-[11px] text-[#5D5E61]">
                  <span>Seller: </span>
                  <span className="font-bold text-[#0B1C30]">
                    Seller #{shortId(currentAuction.seller_id, 8)}
                  </span>
                  <span className="font-mono text-[#6F7976] text-[10px]">
                    ({shortId(currentAuction.seller_id, 16)})
                  </span>
                </div>
              </div>
            </div>

            {/* Price & Bidding Core Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[#F0F2F5]">
              <div className="bg-[#F8F9FF] p-2.5 rounded-lg border border-[#E2E2E5]">
                <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase block">
                  Starting Price
                </span>
                <span className="font-body font-bold text-xs text-[#0B1C30]">
                  {formatCurrency(startingPrice)}
                </span>
              </div>

              <div className="bg-[#EBF7F5] p-2.5 rounded-lg border border-[#C6E4DF]">
                <span className="font-mono text-[9px] font-bold text-[#00453D] uppercase block">
                  Current Highest Bid
                </span>
                <span className="font-heading font-extrabold text-sm text-[#00453D]">
                  {highestBidAmount ? formatCurrency(highestBidAmount / 100) : "—"}
                </span>
              </div>

              <div className="bg-[#F8F9FF] p-2.5 rounded-lg border border-[#E2E2E5] col-span-2 sm:col-span-1">
                <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase block">
                  Total Bids
                </span>
                <span className="font-body font-bold text-xs text-[#0B1C30]">
                  {bids.length} Bids
                </span>
              </div>
            </div>

            {/* Timing & Remaining countdown */}
            <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F8F9FF] p-2.5 rounded-lg border border-[#E2E2E5]">
              <div>
                <span className="text-[#6F7976] block text-[10px]">Start Time:</span>
                <span className="font-medium text-[#0B1C30]">
                  {formatDate(currentAuction.start_at || currentAuction.start_time)}
                </span>
              </div>
              <div>
                <span className="text-[#6F7976] block text-[10px]">End Time / Status:</span>
                <span className="font-bold text-[#00453D]">
                  {timelineText}
                </span>
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* CURRENT LEADING BID / WINNING BID */}
          {/* ========================================================================= */}
          <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                {isCompleted ? "WINNING BID OUTCOME" : "CURRENT LEADING BID"}
              </h4>
              <span className="font-mono text-[10px] text-[#00453D] font-bold bg-[#EBF7F5] px-2 py-0.5 rounded">
                {isCompleted ? "SETTLED" : "HIGHEST OFFER"}
              </span>
            </div>

            {highestBid ? (
              <div className="flex items-center justify-between bg-[#F8F9FF] p-3.5 rounded-lg border border-[#E2E2E5]">
                <div>
                  <div className="font-heading text-xl font-bold text-[#00453D]">
                    {formatCurrency(Number(highestBid.price || highestBid.amount) / 100)}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 text-xs">
                    <span className="font-bold text-[#0B1C30]">
                      Bidder #{shortId(highestBid.bidder_id, 8)}
                    </span>
                    <span className="font-mono text-[#6F7976] text-[11px]">
                      (Bid: #{shortId(highestBid.bid_id || highestBid.id, 6)})
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="inline-flex items-center px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-[#E8F1FF] text-[#1E40AF]">
                    {bids.length} Total Bids
                  </span>
                  <span className="block font-mono text-[10px] text-[#6F7976] mt-1">
                    Submitted: {formatDate(highestBid.submitted_at || highestBid.created_at)}
                  </span>
                </div>
              </div>
            ) : currentMatch?.winning_bid_id ? (
              <div className="flex items-center justify-between bg-[#F8F9FF] p-3.5 rounded-lg border border-[#E2E2E5]">
                <div>
                  <div className="font-mono text-xs text-[#6F7976]">Matched Winning Bid</div>
                  <div className="font-mono text-sm font-bold text-[#00453D]">
                    #{shortId(currentMatch.winning_bid_id, 10)}
                  </div>
                </div>
                <div className="text-right font-mono text-[10px] text-[#6F7976]">
                  Matched: {formatDate(currentMatch.matched_at)}
                </div>
              </div>
            ) : (
              <div className="p-4 bg-[#F8F9FF] rounded-lg border border-[#E2E2E5] text-center text-[#6F7976]">
                No bids placed yet for this lot.
              </div>
            )}
          </div>

          {/* ========================================================================= */}
          {/* BID ACTIVITY TABLE */}
          {/* ========================================================================= */}
          <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                BID ACTIVITY / HISTORY
              </h4>
              <span className="font-mono text-[10px] text-[#6F7976]">
                {bids.length} {bids.length === 1 ? "Bid" : "Bids"} Recorded
              </span>
            </div>

            {bids.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E2E5] font-mono text-[9px] text-[#6F7976] uppercase">
                      <th className="py-2 pr-2">BID ID</th>
                      <th className="py-2 pr-2">BIDDER</th>
                      <th className="py-2 pr-2">AMOUNT</th>
                      <th className="py-2 pr-2 text-center">SEQ</th>
                      <th className="py-2 text-right">TIME</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F2F5]">
                    {sortedBids.map((b, idx) => {
                      const isTop = idx === 0;
                      return (
                        <tr
                          key={b.bid_id || b.id || idx}
                          className={isTop ? "bg-[#EBF7F5]/50 font-bold" : "hover:bg-[#F8F9FF]"}
                        >
                          <td className="py-2 pr-2 font-mono text-[10px] text-[#00453D]">
                            #{shortId(b.bid_id || b.id, 8)}
                          </td>
                          <td className="py-2 pr-2">
                            <span className="text-[#0B1C30] font-medium">
                              #{shortId(b.bidder_id, 6)}
                            </span>
                          </td>
                          <td className="py-2 pr-2 font-bold text-[#0B1C30]">
                            {formatCurrency(Number(b.price || b.amount) / 100)}
                          </td>
                          <td className="py-2 pr-2 text-center font-mono text-[10px] text-[#6F7976]">
                            {b.sequence_no || b.sequence_number || idx + 1}
                          </td>
                          <td className="py-2 text-right font-mono text-[10px] text-[#6F7976]">
                            {formatDate(b.submitted_at || b.created_at)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 bg-[#F8F9FF] rounded-lg border border-[#E2E2E5] text-center text-[#6F7976]">
                No bids recorded for this auction yet.
              </div>
            )}
          </div>

          {/* ========================================================================= */}
          {/* STANDBY REAL-TIME FEED (RESERVED WEBSOCKET SECTION - VISUALLY INTACT) */}
          {/* ========================================================================= */}
          <div className="rounded-xl border border-[#C6E4DF] bg-[#F0FAF7] p-4 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#00453D] animate-ping"></span>
                <h4 className="font-heading text-xs font-bold text-[#00453D]">LIVE BIDDING FEED</h4>
              </div>
              <span className="font-mono text-[9px] font-bold bg-white text-[#00453D] px-2 py-0.5 rounded border border-[#C6E4DF]">
                STANDBY STREAM
              </span>
            </div>
            <p className="font-body text-[11px] text-[#3F4946]">
              Real-time bidding activity will stream here over gateway socket topics once live room connects.
            </p>
            <div className="p-2.5 bg-white/80 rounded-lg border border-dashed border-[#C6E4DF] text-center font-mono text-[10px] text-[#6F7976]">
              ⚡ Topic: auctions.{auctionId} · Realtime feed standby
            </div>
          </div>

          {/* ========================================================================= */}
          {/* AUCTION LIFECYCLE / TIMELINE SECTION */}
          {/* ========================================================================= */}
          <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 shadow-xs space-y-3">
            <h4 className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
              AUCTION TIMELINE & EVENTS
            </h4>

            {timelineEvents.length > 0 ? (
              <div className="space-y-3 pl-1">
                {timelineEvents.map((evt, idx) => (
                  <div key={evt.event_id || idx} className="flex items-start gap-3">
                    <div className="h-4 w-4 rounded-full bg-[#00453D] text-white flex items-center justify-center text-[9px] font-bold shrink-0 mt-0.5">
                      ✓
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-[#0B1C30]">
                          {evt.event_type || "AUCTION_EVENT"}
                        </span>
                        <span className="font-mono text-[10px] text-[#6F7976]">
                          {formatDate(evt.created_at)}
                        </span>
                      </div>
                      {evt.bid_id && (
                        <div className="text-[11px] text-[#5D5E61] font-mono mt-0.5">
                          Related Bid: #{shortId(evt.bid_id, 8)}
                        </div>
                      )}
                      {evt.event_id && (
                        <div className="text-[10px] text-[#6F7976] font-mono">
                          Event ID: #{shortId(evt.event_id, 8)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3 pl-1">
                {/* Fallback canonical timeline representation if no raw events returned */}
                <div className="flex items-start gap-3">
                  <div className="h-4 w-4 rounded-full bg-[#00453D] text-white flex items-center justify-center text-[9px] font-bold shrink-0 mt-0.5">
                    ✓
                  </div>
                  <div>
                    <div className="font-bold text-xs text-[#0B1C30]">Auction Created</div>
                    <div className="text-[11px] text-[#5D5E61]">
                      {currentAuction.created_at ? formatDate(currentAuction.created_at) : "Verified on catalog ledger"}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div
                    className={`h-4 w-4 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 mt-0.5 ${
                      !isUpcoming ? "bg-[#00453D] text-white" : "bg-[#E2E2E5] text-[#6F7976]"
                    }`}
                  >
                    {!isUpcoming ? "✓" : "○"}
                  </div>
                  <div>
                    <div className="font-bold text-xs text-[#0B1C30]">Auction Start / Bidding Window</div>
                    <div className="text-[11px] text-[#5D5E61]">
                      {currentAuction.start_at ? formatDate(currentAuction.start_at) : "Scheduled catalog slot"}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div
                    className={`h-4 w-4 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 mt-0.5 ${
                      isCompleted ? "bg-[#00453D] text-white" : isLive ? "bg-[#00453D] text-white animate-pulse" : "bg-[#E2E2E5] text-[#6F7976]"
                    }`}
                  >
                    {isCompleted ? "✓" : "●"}
                  </div>
                  <div>
                    <div className="font-bold text-xs text-[#0B1C30]">
                      {isCompleted ? "Auction Closed & Matched" : isCancelled ? "Auction Cancelled" : "Bidding In Progress"}
                    </div>
                    <div className="text-[11px] text-[#5D5E61]">
                      {isCompleted
                        ? `Concluded at ${formatDate(currentAuction.closes_at)}`
                        : isCancelled
                        ? "Auction terminated by administration"
                        : `${bids.length} verified bids recorded`}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ========================================================================= */}
          {/* FULFILLMENT & ORDER CONNECTION (IF ORDER EXISTS) */}
          {/* ========================================================================= */}
          {order && (
            <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 shadow-xs space-y-3">
              <h4 className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                ASSOCIATED ORDER
              </h4>

              <div className="p-3 rounded-lg border border-[#E2E2E5] bg-[#F8F9FF] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono font-bold text-xs text-[#0B1C30]">
                      #{shortId(order.order_id || order.id, 8)}
                    </span>
                    <span className="inline-flex items-center ml-2 px-1.5 py-0.5 rounded font-mono text-[8px] font-bold bg-[#EBF7F5] text-[#00453D]">
                      {order.status || "CONFIRMED"}
                    </span>
                  </div>
                  {onNavigateOrder && (
                    <button
                      type="button"
                      onClick={() => onNavigateOrder(order.order_id || order.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#00453D] hover:underline"
                    >
                      <span>View Order</span>
                      <ExternalLinkIcon width={11} height={11} />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-[#E2E2E5]/50">
                  <div>
                    <span className="text-[#6F7976] block text-[10px]">Buyer:</span>
                    <span className="font-medium text-[#0B1C30]">
                      #{shortId(order.buyer_id, 8)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6F7976] block text-[10px]">Amount:</span>
                    <span className="font-bold text-[#00453D]">
                      {formatCurrency(Number(order.amount) / 100)}
                    </span>
                  </div>
                  {order.carrier && (
                    <div>
                      <span className="text-[#6F7976] block text-[10px]">Carrier:</span>
                      <span className="text-[#0B1C30]">{order.carrier}</span>
                    </div>
                  )}
                  {order.tracking_number && (
                    <div>
                      <span className="text-[#6F7976] block text-[10px]">Tracking:</span>
                      <span className="font-mono text-[#0B1C30]">{order.tracking_number}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* CUSTODIAL ESCROW CONNECTION (IF ESCROW EXISTS) */}
          {/* ========================================================================= */}
          {escrow && (
            <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 shadow-xs space-y-3">
              <h4 className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                CUSTODIAL ESCROW
              </h4>

              <div className="p-3 rounded-lg border border-[#C6E4DF] bg-[#EBF7F5]/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono font-bold text-xs text-[#0B1C30]">
                      #{shortId(escrow.escrow_id || escrow.id, 8)}
                    </span>
                    <span className="inline-flex items-center ml-2 px-1.5 py-0.5 rounded font-mono text-[8px] font-bold bg-[#00453D] text-white">
                      {escrow.status || "HELD"}
                    </span>
                  </div>
                  {onNavigateEscrow && (
                    <button
                      type="button"
                      onClick={() => onNavigateEscrow(escrow.escrow_id || escrow.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#00453D] hover:underline"
                    >
                      <span>View Escrow</span>
                      <ExternalLinkIcon width={11} height={11} />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-[#C6E4DF]/50">
                  <div>
                    <span className="text-[#00453D] block text-[10px]">Protected Balance:</span>
                    <span className="font-bold text-[#00453D]">
                      {formatCurrency(Number(escrow.amount) / 100)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6F7976] block text-[10px]">Created:</span>
                    <span className="text-[#0B1C30]">
                      {formatDate(escrow.created_at || escrow.protection_started_at)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* DRAWER FOOTER */}
        {/* ========================================================================= */}
        <div className="px-6 py-4 border-t border-[#E2E2E5] bg-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#E2E2E5] text-[#0B1C30] font-semibold text-xs hover:bg-[#F8F9FF] transition-colors"
            >
              Close
            </button>

            {/* Cancel Auction Admin Action */}
            {!isCancelled && !isCompleted && (
              <button
                type="button"
                onClick={() => {
                  setCancelError(null);
                  setShowCancelModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#F8B4B4] bg-[#FDF2F2] text-[#BA1A1A] font-bold text-xs hover:bg-rose-100 transition-colors"
              >
                <AlertTriangleIcon width={12} height={12} />
                <span>Cancel Auction</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onNavigateSeller && currentAuction.seller_id && (
              <button
                type="button"
                onClick={() => onNavigateSeller(currentAuction.seller_id)}
                className="px-3.5 py-2 rounded-lg border border-[#E2E2E5] text-[#0B1C30] font-semibold text-xs hover:bg-[#F8F9FF] transition-colors"
              >
                View Seller
              </button>
            )}
            <a
              href={`/auctions/${auctionId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00453D] text-white font-bold text-xs hover:bg-[#005F54] transition-colors shadow-xs"
            >
              <span>View Public Lot</span>
              <ExternalLinkIcon width={12} height={12} />
            </a>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* CANCEL CONFIRMATION MODAL */}
      {/* ========================================================================= */}
      {showCancelModal && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => {
            if (!cancelling) setShowCancelModal(false);
          }}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 space-y-4 border border-[#E2E2E5]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-[#FDF2F2] border border-[#F8B4B4] flex items-center justify-center text-[#BA1A1A] text-lg font-bold shrink-0">
                ⚠️
              </div>
              <div>
                <h3 className="font-heading text-base font-bold text-[#0B1C30]">
                  Cancel Auction?
                </h3>
                <p className="font-body text-xs text-[#5D5E61]">
                  This action will close bidding and terminate the auction lifecycle.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-[#F8F9FF] rounded-xl border border-[#E2E2E5] space-y-1 text-xs">
              <div className="font-bold text-[#0B1C30]">
                {currentAuction.title || `Auction Lot #${shortId(auctionId)}`}
              </div>
              <div className="font-mono text-[10px] text-[#6F7976]">
                Auction ID: #{auctionId}
              </div>
              {currentAuction.seller_id && (
                <div className="text-[11px] text-[#5D5E61]">
                  Seller: #{shortId(currentAuction.seller_id, 8)}
                </div>
              )}
            </div>

            {cancelError && (
              <div className="p-3 rounded-lg bg-[#FDF2F2] border border-[#F8B4B4] text-xs text-[#BA1A1A]">
                {cancelError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setShowCancelModal(false)}
                className="px-4 py-2 rounded-lg border border-[#E2E2E5] text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF] disabled:opacity-50"
              >
                Keep Auction
              </button>

              <button
                type="button"
                disabled={cancelling}
                onClick={handleConfirmCancel}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#BA1A1A] text-white text-xs font-bold hover:bg-rose-700 transition-colors disabled:opacity-50 shadow-xs"
              >
                {cancelling ? (
                  <>
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                    <span>Cancelling...</span>
                  </>
                ) : (
                  <span>Confirm Cancellation</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

