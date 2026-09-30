import React from "react";
import { Link } from "react-router-dom";
import {
  ClockIcon,
  ArrowLeftIcon,
} from "../ui/icons";
import { shortId } from "../../utils/formatters";

export default function AuctionHeader({
  auction,
  countdown,
  startsCountdown,
}) {
  const isLive = auction?.status === "OPEN";
  const isScheduled = auction?.status === "SCHEDULED";
  const isClosed = auction?.status === "CLOSED" || auction?.status === "MATCHED";

  // Real ID display
  const rawId = auction?.id || "";
  const displayId = rawId ? `#AUC-${shortId(rawId, 6).toUpperCase()}` : "";

  // Real seller info
  const sellerDisplayName = auction?.seller_name
    ? auction.seller_username
      ? `${auction.seller_name} (@${auction.seller_username.replace(/^@/, "")})`
      : auction.seller_name
    : auction?.seller_username
    ? (auction.seller_username.startsWith("@") ? auction.seller_username : `@${auction.seller_username}`)
    : auction?.seller_id
    ? auction.seller_id
    : "Seller";

  const categoryName = auction?.category ? String(auction.category).toUpperCase() : null;

  return (
    <div className="space-y-4">
      {/* Breadcrumb Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <nav className="flex items-center gap-2 font-body text-[#64748B]">
          <Link
            to="/auctions"
            className="inline-flex items-center gap-1.5 font-medium hover:text-[#00453D] transition-colors"
          >
            <ArrowLeftIcon width={13} height={13} />
            <span>Back to Auctions</span>
          </Link>
          <span className="text-[#CBD5E1]">/</span>
          <Link to="/auctions" className="font-semibold text-[#64748B] hover:text-[#00453D] uppercase tracking-wider text-[11px]">
            AUCTIONS
          </Link>
          <span className="text-[#CBD5E1]">/</span>
          <span className="font-medium text-[#0F172A] truncate max-w-[240px] sm:max-w-[340px]">
            {auction?.title || "Auction"}
          </span>
        </nav>
      </div>

      {/* Main Title & Seller Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-1 pb-2 border-b border-[#E2E8F0]">
        <div className="space-y-1.5">
          {/* Metadata ID & Category */}
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
            {displayId && <span className="text-[#005F54]">{displayId}</span>}
            {displayId && categoryName && <span className="text-[#94A3B8]">•</span>}
            {categoryName && (
              <span className="text-[#64748B] tracking-wider uppercase">{categoryName}</span>
            )}
          </div>

          {/* Large Title */}
          <h1 className="font-heading text-2xl sm:text-3xl lg:text-[32px] font-extrabold tracking-tight text-[#0B1C30] leading-tight">
            {auction?.title || "Auction Listing"}
          </h1>

          {/* Seller Metadata */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B] pt-0.5">
            <span>
              Seller: <strong className="font-semibold text-[#005F54]">{sellerDisplayName}</strong>
            </span>
          </div>
        </div>

        {/* Right Status and Timer Badges */}
        <div className="flex items-center gap-2.5 self-start lg:self-center shrink-0">
          {isLive && (
            <>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#D1F4EC] text-[#005F54] font-bold text-xs tracking-wider uppercase">
                <span className="h-2 w-2 rounded-full bg-[#005F54] animate-pulse"></span>
                <span>LIVE</span>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[#334155] font-mono text-xs font-semibold">
                <ClockIcon width={14} height={14} className="text-[#64748B]" />
                <span>
                  {countdown?.isPast ? "Closing…" : `Ends in ${countdown?.digitalLabel || countdown?.label || "—"}`}
                </span>
              </div>
            </>
          )}

          {isScheduled && (
            <>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] font-bold text-xs tracking-wider uppercase">
                <ClockIcon width={13} height={13} className="text-[#92400E]" />
                <span>SCHEDULED</span>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[#334155] font-mono text-xs font-semibold">
                <ClockIcon width={14} height={14} className="text-[#64748B]" />
                <span>Starts in {startsCountdown?.label || "—"}</span>
              </div>
            </>
          )}

          {isClosed && (
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] font-mono text-xs font-semibold">
              <span className="h-2 w-2 rounded-full bg-[#94A3B8]"></span>
              <span>AUCTION CLOSED</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
