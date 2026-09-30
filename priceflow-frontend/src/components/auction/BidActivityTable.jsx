import React from "react";
import { formatCurrency, formatTimeAgo } from "../../utils/formatters";

export default function BidActivityTable({ bids = [], startingPrice = 0, isLive = true }) {
  // Sort bids descending by timestamp (newest first)
  const sortedBids = [...bids].sort((a, b) => {
    const timeA = new Date(a.timestamp || a.submitted_at || 0).getTime();
    const timeB = new Date(b.timestamp || b.submitted_at || 0).getTime();
    return timeB - timeA;
  });

  const totalBidsCount = sortedBids.length;

  // Determine highest bid amount accurately
  const maxBidAmount = sortedBids.reduce((max, b) => {
    const amt = Number(b.amount || b.price || 0);
    return amt > max ? amt : max;
  }, 0);

  return (
    <div className="space-y-4 pt-2">
      {/* Table Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h2 className="font-heading text-lg sm:text-xl font-extrabold text-[#0B1C30]">
            Bid Activity
          </h2>
          <span className="rounded-full bg-[#F1F5F9] border border-[#E2E8F0] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#64748B]">
            {totalBidsCount} {totalBidsCount === 1 ? "bid" : "bids"} placed
          </span>
        </div>

        {isLive && (
          <div className="flex items-center gap-2 text-xs font-mono text-[#005F54] font-bold">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#10B981]"></span>
            </span>
            <span className="text-[11px] tracking-wider uppercase text-[#0F172A]">
              Live updates
            </span>
          </div>
        )}
      </div>

      {/* Table Container */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] font-mono text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              <tr>
                <th className="px-5 py-3.5">BIDDER</th>
                <th className="px-5 py-3.5">BID AMOUNT</th>
                <th className="px-5 py-3.5">TIMESTAMP</th>
                <th className="px-5 py-3.5 text-right">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {sortedBids.length > 0 ? (
                sortedBids.map((bid, index) => {
                  const bidAmount = Number(bid.amount || bid.price || 0);
                  const isHighest = maxBidAmount > 0 && bidAmount === maxBidAmount;
                  const isStarting = startingPrice > 0 && bidAmount === startingPrice && !isHighest;
                  const isLatestNonTop = index === 0 && !isHighest;

                  // Real bidder identity: display name/username if available, or full bidder_id
                  let displayName = bid?.bidder_id || "Bidder";
                  let subLabel = null;

                  if (bid.bidder_name || bid.name) {
                    displayName = bid.bidder_name || bid.name;
                    if (bid.bidder_username || bid.username) {
                      const uname = bid.bidder_username || bid.username;
                      subLabel = uname.startsWith("@") ? uname : `@${uname}`;
                    }
                  } else if (bid.bidder_username || bid.username) {
                    const uname = bid.bidder_username || bid.username;
                    displayName = uname.startsWith("@") ? uname : `@${uname}`;
                  } else if (bid.bidder_id) {
                    displayName = bid.bidder_id;
                  }

                  const timestampStr = bid.timestamp || bid.submitted_at;

                  return (
                    <tr
                      key={bid.id || bid.bid_id || index}
                      className="hover:bg-[#F8FAFC] transition-colors"
                    >
                      {/* Bidder Profile */}
                      <td className="px-5 py-3.5">
                        <div>
                          <div className="font-semibold text-[#0B1C30] font-mono break-all text-xs">
                            {displayName}
                          </div>
                          {subLabel && (
                            <div className="font-mono text-[10px] text-[#64748B]">
                              {subLabel}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Bid Amount */}
                      <td className="px-5 py-3.5 font-mono text-xs sm:text-[13px] font-bold text-[#0B1C30]">
                        {formatCurrency(bidAmount)}
                      </td>

                      {/* Timestamp */}
                      <td className="px-5 py-3.5 font-mono text-xs text-[#64748B]">
                        {timestampStr ? formatTimeAgo(timestampStr) : "—"}
                      </td>

                      {/* Bid Status Badge */}
                      <td className="px-5 py-3.5 text-right">
                        {isHighest ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#00453D] px-2.5 py-1 font-mono text-[10px] font-bold text-white shadow-2xs">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#8CD6C8]"></span>
                            Highest Bid
                          </span>
                        ) : isLatestNonTop ? (
                          <span className="inline-flex items-center rounded-md bg-amber-50 border border-amber-200 px-2.5 py-1 font-mono text-[10px] font-semibold text-amber-800">
                            Latest
                          </span>
                        ) : isStarting ? (
                          <span className="inline-flex items-center rounded-md bg-[#F1F5F9] border border-[#E2E8F0] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#64748B]">
                            Starting Bid
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-[#F1F5F9] border border-[#E2E8F0] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#64748B]">
                            Outbid
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-[#64748B]">
                    <p className="font-medium text-xs text-[#0B1C30]">No bids yet.</p>
                    <p className="mt-1 text-[11px] text-[#64748B]">
                      Starting price: {formatCurrency(startingPrice)}. Be the first to bid.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
