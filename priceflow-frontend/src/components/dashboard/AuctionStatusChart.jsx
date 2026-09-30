import React from "react";

export default function AuctionStatusChart({ auctions = [], loading = false }) {
  if (loading) {
    return (
      <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="space-y-1">
          <div className="h-5 w-32 animate-pulse rounded bg-[#E2E2E5]" />
          <div className="h-3.5 w-48 animate-pulse rounded bg-[#F1F5F9]" />
        </div>
        <div className="flex h-56 items-center justify-center">
          <div className="h-36 w-36 animate-pulse rounded-full border-8 border-[#E2E2E5] border-t-transparent" />
        </div>
      </div>
    );
  }

  const openCount = auctions.filter((a) => (a.status || "").toUpperCase() === "OPEN").length;
  const scheduledCount = auctions.filter(
    (a) => (a.status || "").toUpperCase() === "SCHEDULED"
  ).length;
  const closedCount = auctions.filter(
    (a) => (a.status || "").toUpperCase() === "CLOSED"
  ).length;
  const matchedCount = auctions.filter(
    (a) => (a.status || "").toUpperCase() === "MATCHED"
  ).length;

  const total = auctions.length;

  const statusSegments = [
    { key: "OPEN", label: "Open", count: openCount, color: "#005F54" },
    { key: "SCHEDULED", label: "Scheduled", count: scheduledCount, color: "#0284C7" },
    { key: "CLOSED", label: "Closed", count: closedCount, color: "#94A3B8" },
    { key: "MATCHED", label: "Matched", count: matchedCount, color: "#10B981" },
  ];

  const radius = 58;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;

  let accumulatedOffset = 0;
  const segmentsWithDash = statusSegments.map((segment) => {
    const percentage = total > 0 ? segment.count / total : 0;
    const strokeDasharray = `${percentage * circumference} ${circumference}`;
    const strokeDashoffset = -accumulatedOffset;
    accumulatedOffset += percentage * circumference;
    return {
      ...segment,
      percentage: total > 0 ? Math.round(percentage * 100) : 0,
      strokeDasharray,
      strokeDashoffset,
    };
  });

  return (
    <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-5 sm:p-6 shadow-sm space-y-5 flex flex-col justify-between">
      {/* Title & Description */}
      <div>
        <h2 className="font-heading text-base font-bold text-[#0B1C30]">
          Auction Status
        </h2>
        <p className="font-body text-xs text-[#5D5E61] mt-0.5">
          Current distribution of auctions across the marketplace.
        </p>
      </div>

      {total === 0 ? (
        <div className="flex h-56 flex-col items-center justify-center rounded-md border border-dashed border-[#BEC9C5] bg-[#F8F9FF] p-6 text-center text-[#5D5E61]">
          <p className="font-body text-xs font-semibold text-[#0B1C30]">
            No auctions available yet.
          </p>
          <span className="font-body text-[11px] text-[#6F7976] mt-0.5">
            Registered auctions will be grouped by status.
          </span>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center justify-around gap-6 py-2">
          {/* Donut Chart SVG */}
          <div className="relative flex items-center justify-center shrink-0">
            <svg
              width="160"
              height="160"
              viewBox="0 0 160 160"
              className="rotate-[-90deg]"
            >
              {/* Background Track */}
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#F1F5F9"
                strokeWidth={strokeWidth}
              />
              {/* Status Slices */}
              {segmentsWithDash.map((seg) => {
                if (seg.count === 0) return null;
                return (
                  <circle
                    key={seg.key}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={seg.strokeDasharray}
                    strokeDashoffset={seg.strokeDashoffset}
                    strokeLinecap="butt"
                    className="transition-all duration-500 ease-out"
                  />
                );
              })}
            </svg>

            {/* Center Label */}
            <div className="absolute flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6F7976]">
                TOTAL
              </span>
              <span className="font-mono text-xl sm:text-2xl font-extrabold text-[#0B1C30] leading-none mt-0.5">
                {total}
              </span>
            </div>
          </div>

          {/* Status Breakdown Legend */}
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-2.5 w-full max-w-[200px] font-body text-xs">
            {segmentsWithDash.map((seg) => (
              <div
                key={seg.key}
                className="flex items-center justify-between gap-2 rounded-md bg-[#F8F9FF] border border-[#E2E2E5] px-2.5 py-1.5"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="font-semibold text-[#0B1C30] text-[11px]">
                    {seg.label}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-[#5D5E61] flex items-center gap-1.5">
                  <span className="font-bold text-[#0B1C30]">{seg.count}</span>
                  <span className="text-[10px] text-[#6F7976]">({seg.percentage}%)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
