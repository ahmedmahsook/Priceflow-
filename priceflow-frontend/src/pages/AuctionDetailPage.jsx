import React, { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { getAuction, getTopBid, getAuctionResult } from "../api/auctions";
import StatusBadge from "../components/ui/StatusBadge";
import useCountdown from "../hooks/useCountdown";
import useAuctionWebSocket from "../hooks/useAuctionWebSocket";
import BidForm from "../components/auction/BidForm";
import {
  ClockIcon,
  CalendarIcon,
  ShieldCheckIcon,
} from "../components/ui/icons";
import { formatDate, formatCurrency, shortId } from "../utils/formatters";

export default function AuctionDetailPage() {
  const { id } = useParams();

  const [auction, setAuction] = useState(null);
  const [topBid, setTopBid] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [imgError, setImgError] = useState(false);
  const [outbidMessage, setOutbidMessage] = useState(null);

  async function loadAuctionDetails() {
    setLoading(true);
    setError(null);

    try {
      const res = await getAuction(id);
      setAuction(res.data);

      try {
        const topRes = await getTopBid(id);
        setTopBid(topRes.data);
      } catch {
        setTopBid(null);
      }

      if (
        res.data?.status === "CLOSED" ||
        res.data?.status === "MATCHED"
      ) {
        try {
          const resResult = await getAuctionResult(id);
          setResult(resResult.data);
        } catch {
          setResult(null);
        }
      }
    } catch {
      setError("Failed to load auction details. It may not exist.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (id) {
      loadAuctionDetails();
    }
  }, [id]);

  useEffect(() => {
    setImgError(false);
  }, [auction?.image_url]);

  const handleWsMessage = useCallback((message) => {
    switch (message.type) {
      case "BID_PLACED":
        setTopBid({
          bidder_id: message.bid.bidder_id,
          amount: message.bid.amount,
          timestamp: new Date().toISOString(),
        });
        break;

      case "BID_CANCELLED":
        setTopBid(
          message.new_top_bid
            ? {
                bidder_id: message.new_top_bid.bidder_id,
                amount: message.new_top_bid.amount,
                timestamp: new Date().toISOString(),
              }
            : null
        );
        break;

      case "AUCTION_EXTENDED":
        setAuction((prev) =>
          prev
            ? {
                ...prev,
                closes_at: message.closes_at,
              }
            : prev
        );
        break;

      case "OUTBID":
        setOutbidMessage(
          `You have been outbid. New top bid: ${message.new_top_bid.amount}`
        );
        break;

      default:
        break;
    }
  }, []);

  useAuctionWebSocket(id, handleWsMessage);

  const closesCountdown = useCountdown(
    auction?.status === "OPEN" ? auction?.closes_at : null
  );

  const startsCountdown = useCountdown(
    auction?.status === "SCHEDULED" ? auction?.start_at : null
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-20 text-center font-body text-[#5D5E61]">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#00453D] border-t-transparent"></div>
        <p className="mt-3 text-xs">Loading auction details…</p>
      </div>
    );
  }

  if (error || !auction) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-16 font-body">
        <div className="rounded-lg border border-[#BEC9C5] bg-rose-50 p-8 text-center space-y-4">
          <p className="text-sm font-bold text-[#BA1A1A]">
            {error || "Auction not found."}
          </p>

          <Link
            to="/auctions"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#00453D] px-4 py-2 text-xs font-semibold text-white"
          >
            Back to Explorer
          </Link>
        </div>
      </div>
    );
  }

  const showImage = Boolean(auction.image_url) && !imgError;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 font-body text-xs text-[#6F7976]">
        <Link to="/auctions" className="hover:text-[#00453D]">
          Auctions
        </Link>

        <span>/</span>

        <span className="font-mono text-[#0B1C30] font-semibold">
          #{shortId(auction.id, 8)}
        </span>
      </nav>

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column */}
        <div className="lg:col-span-8 space-y-6">

          {/* Auction Image */}
          <div className="overflow-hidden rounded-lg border border-[#BEC9C5] bg-[#F8F9FF] shadow-sm">
            {showImage ? (
              <img
                src={auction.image_url}
                alt={auction.title || "Auction item"}
                onError={() => setImgError(true)}
                className="h-[320px] w-full object-cover sm:h-[420px]"
              />
            ) : (
              <div className="flex h-[320px] items-center justify-center bg-gradient-to-br from-[#00453D] via-[#005F54] to-[#0B1C30] sm:h-[420px]">
                <div className="text-center text-white">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-white/60">
                    Auction ID
                  </span>

                  <div className="mt-1 font-mono text-xl font-bold">
                    #{shortId(auction.id, 8)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Header Banner */}
          <div className="rounded-lg border border-[#BEC9C5] bg-gradient-to-br from-[#00453D] via-[#005F54] to-[#0B1C30] p-8 text-white shadow-md relative overflow-hidden">
            <div className="relative z-10 space-y-4">

              <div className="flex items-center gap-3">
                <StatusBadge status={auction.status} />

                <span className="font-mono text-xs text-white/70">
                  ID: {auction.id}
                </span>
              </div>

              {/* Auction Title */}
              <div>
                <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  {auction.title || `Auction #${shortId(auction.id, 8)}`}
                </h1>

                {auction.description && (
                  <p className="mt-2 max-w-2xl font-body text-sm leading-relaxed text-white/75">
                    {auction.description}
                  </p>
                )}
              </div>

              {/* Countdown */}
              <div className="pt-2 flex flex-wrap items-center gap-4 font-mono text-xs text-[#8CD6C8]">
                {auction.status === "OPEN" && (
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-3 py-1 text-[#8CD6C8] font-bold backdrop-blur-md">
                    <ClockIcon width={14} height={14} />

                    Time Remaining:{" "}
                    {closesCountdown.isPast
                      ? "Closing…"
                      : closesCountdown.label}
                  </span>
                )}

                {auction.status === "SCHEDULED" && (
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-3 py-1 text-amber-300 font-bold backdrop-blur-md">
                    <CalendarIcon width={14} height={14} />

                    Starts in: {startsCountdown.label}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Auction Result Card */}
          {(auction.status === "CLOSED" ||
            auction.status === "MATCHED") && (
            <div className="rounded-lg border border-[#BEC9C5] bg-[#DCE9FF]/50 p-6 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-3">
                <span className="font-heading text-xs font-bold text-[#00453D] uppercase tracking-wider flex items-center gap-2">
                  <ShieldCheckIcon
                    width={16}
                    height={16}
                    className="text-[#00453D]"
                  />

                  Auction Settled & Result Finalized
                </span>

                <StatusBadge status={auction.status} />
              </div>

              {result ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">

                  {/* Winning Amount */}
                  <div>
                    <span className="font-body text-[11px] text-[#6F7976] font-medium block">
                      Winning Amount
                    </span>

                    <span className="font-mono text-xl font-bold text-[#00453D]">
                      {formatCurrency(
                        result.winning_bid_amount ||
                          result.price ||
                          0
                      )}
                    </span>
                  </div>

                  {/* Winning Bidder */}
                  <div>
                    <span className="font-body text-[11px] text-[#6F7976] font-medium block">
                      Winning Bidder
                    </span>

                    <span className="font-mono text-xs font-semibold text-[#0B1C30]">
                      {result.winner_id ||
                        result.buyer_id ||
                        "—"}
                    </span>
                  </div>

                  {/* Matched Time */}
                  <div>
                    <span className="font-body text-[11px] text-[#6F7976] font-medium block">
                      Matched Time
                    </span>

                    <span className="font-mono text-xs text-[#3F4946]">
                      {formatDate(result.matched_at)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="font-body text-xs text-[#3F4946]">
                  Auction concluded. Final trade match processed by
                  gateway.
                </p>
              )}
            </div>
          )}

          {/* Specifications & Details */}
          <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-6 shadow-sm space-y-4">
            <h2 className="font-heading text-base font-bold text-[#0B1C30] border-b border-[#E2E2E5] pb-3">
              Auction Parameters & Specifications
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono text-xs">

              {/* Starting Price */}
              <div className="space-y-1 bg-[#F8F9FF] p-3 rounded-md">
                <span className="font-body text-[11px] text-[#6F7976]">
                  Starting Price
                </span>

                <div className="font-bold text-[#00453D] text-lg">
                  {formatCurrency(auction.starting_price)}
                </div>
              </div>

              {/* Seller */}
              <div className="space-y-1 bg-[#F8F9FF] p-3 rounded-md">
                <span className="font-body text-[11px] text-[#6F7976]">
                  Seller User ID
                </span>

                <div className="font-bold text-[#0B1C30] text-sm truncate">
                  {auction.seller_id || "—"}
                </div>
              </div>

              {/* Status */}
              <div className="space-y-1 bg-[#F8F9FF] p-3 rounded-md">
                <span className="font-body text-[11px] text-[#6F7976]">
                  Auction Status
                </span>

                <div>
                  <StatusBadge status={auction.status} />
                </div>
              </div>

              {/* Start Date */}
              <div className="space-y-1 bg-[#F8F9FF] p-3 rounded-md">
                <span className="font-body text-[11px] text-[#6F7976]">
                  Bidding Start Date
                </span>

                <div className="font-semibold text-[#3F4946]">
                  {formatDate(auction.start_at)}
                </div>
              </div>

              {/* Closing Date */}
              <div className="space-y-1 bg-[#F8F9FF] p-3 rounded-md">
                <span className="font-body text-[11px] text-[#6F7976]">
                  Closing Date & Time
                </span>

                <div className="font-semibold text-[#3F4946]">
                  {formatDate(auction.closes_at)}
                </div>
              </div>
            </div>
          </div>

          {outbidMessage && (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-4 font-body text-sm text-amber-800">
              {outbidMessage}
            </div>
          )}

          {/* Top Bid Status */}
          <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-3">
              <h2 className="font-heading text-base font-bold text-[#0B1C30]">
                Current Top Bid Status
              </h2>

              <button
                type="button"
                onClick={loadAuctionDetails}
                className="font-body text-xs text-[#005F54] font-semibold hover:underline"
              >
                Refresh Data
              </button>
            </div>

            {topBid ? (
              <div className="rounded-md bg-[#EFF4FF] border border-[#8CD6C8] p-4 flex flex-col sm:flex-row items-center justify-between gap-4">

                <div className="space-y-1 text-center sm:text-left">
                  <span className="font-body text-[11px] font-semibold text-[#00453D] uppercase tracking-wider">
                    Highest Active Bidder
                  </span>

                  <div className="font-mono text-xs font-bold text-[#0B1C30]">
                    Bidder #{topBid.bidder_id}
                  </div>

                  <div className="font-mono text-[10px] text-[#6F7976]">
                    Placed: {formatDate(topBid.timestamp)}
                  </div>
                </div>

                <div className="text-center sm:text-right">
                  <span className="font-body text-[11px] text-[#6F7976] block">
                    Top Amount
                  </span>

                  <span className="font-mono text-2xl font-bold text-[#00453D]">
                    {formatCurrency(topBid.amount)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-md bg-[#F8F9FF] p-6 text-center font-body text-xs text-[#6F7976]">
                No bids recorded for this auction yet. Be the first
                to place a bid!
              </div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <BidForm
            auction={auction}
            topBid={topBid}
            onBidSuccess={loadAuctionDetails}
          />
        </div>
      </div>
    </div>
  );
}