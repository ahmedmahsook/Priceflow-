import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import StatusBadge from "../ui/StatusBadge";
import { ClockIcon, CalendarIcon, ArrowRightIcon } from "../ui/icons";
import useCountdown from "../../hooks/useCountdown";
import { formatDate, formatCurrency, shortId } from "../../utils/formatters";

const ENDING_SOON_THRESHOLD_MS = 60 * 60 * 1000; // 1 hour

const COVER_GRADIENTS = {
  open: "bg-gradient-to-br from-[#00453D] to-[#0B1C30]",
  scheduled: "bg-gradient-to-br from-[#0B1C30] to-[#3F4946]",
  closed: "bg-gradient-to-br from-[#3F4946] to-[#5D5E61]",
  matched: "bg-gradient-to-br from-[#005F54] to-[#0B1C30]",
  cancelled: "bg-gradient-to-br from-[#93000A] to-[#0B1C30]",
};

export default function AuctionCard({ auction, topBid }) {
  const {
    id,
    seller_id: sellerId,
    title,
    description,
    image_url: imageUrl,
    starting_price: startingPrice,
    start_at: startAt,
    closes_at: closesAt,
    status,
  } = auction || {};

  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imageUrl]);

  const closesCountdown = useCountdown(status === "OPEN" ? closesAt : null);
  const startsCountdown = useCountdown(
    status === "SCHEDULED" ? startAt : null
  );

  const isEndingSoon =
    status === "OPEN" &&
    !closesCountdown.isPast &&
    closesCountdown.ms <= ENDING_SOON_THRESHOLD_MS;

  const badgeStatus = isEndingSoon ? "ENDING-SOON" : status;

  const coverGradient =
    COVER_GRADIENTS[(status || "closed").toLowerCase()] ||
    COVER_GRADIENTS.closed;

  const showImage = Boolean(imageUrl) && !imgError;

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] transition-all duration-200 hover:border-[#BEC9C5] hover:shadow-md">
      {/* Top Visual */}
      <div
        className={`relative aspect-[16/10] overflow-hidden ${coverGradient}`}
      >
        {showImage ? (
          <img
            src={imageUrl}
            alt={title || "Auction item"}
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center p-4 text-white">
            <div className="flex flex-col items-center justify-center text-center space-y-1">
              <span className="font-heading text-sm font-bold text-white/90 uppercase tracking-wider">
                PriceFlow Marketplace
              </span>
              <span className="font-heading text-base font-extrabold text-white line-clamp-2 px-2">
                {title || "Market Listing"}
              </span>
            </div>
          </div>
        )}

        <div className="absolute left-3 top-3">
          <StatusBadge status={badgeStatus} />
        </div>

        {topBid && topBid.amount !== undefined && (
          <div className="absolute right-3 bottom-3 rounded-md bg-[#0B1C30]/80 px-2.5 py-1 font-mono text-xs font-semibold text-[#8CD6C8] border border-white/10">
            Top Bid: {formatCurrency(topBid.amount)}
          </div>
        )}
      </div>

      {/* Content Body */}
      <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
        <div className="space-y-3">
          {/* Title */}
          <div>
            <h3 className="font-heading text-base font-bold text-[#0B1C30] group-hover:text-[#00453D] transition-colors">
              {title || "Marketplace Auction"}
            </h3>

            {description && (
              <p className="mt-1.5 line-clamp-2 font-body text-xs text-[#5D5E61]">
                {description}
              </p>
            )}
          </div>

          {/* Starting Price */}
          <div className="flex items-center justify-between">
            <span className="font-body text-xs font-medium text-[#6F7976]">
              Starting Price
            </span>

            <span className="font-mono text-sm font-bold text-[#00453D]">
              {formatCurrency(startingPrice)}
            </span>
          </div>

          {/* Seller */}
          <div className="flex items-center gap-2 font-body text-xs text-[#5D5E61]">
            <span className="font-medium text-[#6F7976]">Seller:</span>

            <span className="font-semibold text-[#0B1C30] bg-[#EFF4FF] px-2 py-0.5 rounded text-[11px]">
              {auction?.seller_username
                ? (auction.seller_username.startsWith("@") ? auction.seller_username : `@${auction.seller_username}`)
                : auction?.seller_name || "Verified Seller"}
            </span>
          </div>

          <div className="h-px w-full bg-[#E2E2E5]" />

          {/* Time Remaining */}
          <div className="flex items-center justify-between font-body text-xs">
            <span className="text-[#6F7976] font-medium">Timing</span>

            {status === "OPEN" && (
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-xs font-semibold ${
                  isEndingSoon ? "text-[#BA1A1A]" : "text-[#0B1C30]"
                }`}
              >
                <ClockIcon width={14} height={14} />

                {closesCountdown.isPast
                  ? "Closing…"
                  : closesCountdown.label}
              </span>
            )}

            {status === "SCHEDULED" && (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#3F4946]">
                <CalendarIcon width={14} height={14} />

                {startsCountdown.isPast
                  ? "Starting…"
                  : `Starts in ${startsCountdown.label}`}
              </span>
            )}

            {(status === "CLOSED" ||
              status === "MATCHED" ||
              status === "CANCELLED") && (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#6F7976]">
                <CalendarIcon width={14} height={14} />
                {formatDate(closesAt)}
              </span>
            )}
          </div>
        </div>

        {/* Action Button */}
        <div>
          <Link
            to={`/auctions/${id}`}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-[#005F54] bg-[#FFFFFF] px-4 py-2 font-body text-xs font-semibold text-[#005F54] transition-all hover:bg-[#00453D] hover:text-white"
          >
            View Auction
            <ArrowRightIcon width={14} height={14} />
          </Link>
        </div>
      </div>
    </article>
  );
}