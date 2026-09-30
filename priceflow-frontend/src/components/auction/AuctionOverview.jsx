import React from "react";
import { formatDate, formatCurrency } from "../../utils/formatters";

export default function AuctionOverview({ auction }) {
  const description = auction?.description || "No description provided.";

  const startingPrice = auction?.starting_price ? Number(auction.starting_price) : 0;
  const startAt = formatDate(auction?.start_at);
  const closesAt = formatDate(auction?.closes_at);
  const status = auction?.status || "—";

  const specs = [
    { label: "STARTING PRICE", value: formatCurrency(startingPrice) },
    { label: "AUCTION START", value: startAt },
    { label: "AUCTION END", value: closesAt },
    { label: "STATUS", value: status },
  ];

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs space-y-5">
      {/* Title & Description */}
      <div className="space-y-2">
        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
          AUCTION DESCRIPTION
        </span>
        <p className="font-body text-[13px] sm:text-sm leading-relaxed text-[#334155] whitespace-pre-line">
          {description}
        </p>
      </div>

      {/* Real Specifications Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
        {specs.map((item, idx) => (
          <div
            key={idx}
            className="rounded-lg p-3.5 border bg-[#F8FAFC] border-[#E2E8F0]"
          >
            <span className="block font-mono text-[10px] font-bold text-[#64748B] uppercase tracking-wider">
              {item.label}
            </span>
            <span className="mt-1 block font-mono text-xs sm:text-[13px] font-bold text-[#0F172A]">
              {item.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
