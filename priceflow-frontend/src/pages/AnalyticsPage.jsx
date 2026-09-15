import React, { useEffect, useState } from "react";
import { getAuctions, getMatches } from "../api/auctions";
import { formatCurrency } from "../utils/formatters";

export default function AnalyticsPage() {
  const [auctions, setAuctions] = useState([]);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadAnalytics() {
      setLoading(true);
      try {
        const [aRes, mRes] = await Promise.allSettled([getAuctions(), getMatches()]);
        if (cancelled) return;

        if (aRes.status === "fulfilled" && Array.isArray(aRes.value.data)) {
          setAuctions(aRes.value.data);
        }
        if (mRes.status === "fulfilled" && Array.isArray(mRes.value.data)) {
          setMatches(mRes.value.data);
        }
      } catch {
        // handle silently
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadAnalytics();
    return () => {
      cancelled = true;
    };
  }, []);

  const liveCount = auctions.filter((a) => a.status === "OPEN").length;
  const scheduledCount = auctions.filter((a) => a.status === "SCHEDULED").length;
  const closedCount = auctions.filter((a) => a.status === "CLOSED" || a.status === "MATCHED").length;
  const totalVolume = matches.reduce((acc, m) => acc + Number(m.price || 0), 0);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 space-y-8">
      <div>
        <h1 className="font-heading text-3xl font-extrabold text-[#0B1C30]">
          Market Analytics & Gateway Stats
        </h1>
        <p className="font-body text-sm text-[#5D5E61] mt-1">
          Real-time metrics computed directly from active backend gateway instances.
        </p>
      </div>

      {/* Analytics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-6 shadow-sm space-y-2">
          <span className="font-body text-xs font-semibold text-[#6F7976] uppercase tracking-wider">
            Total Auctions Registered
          </span>
          <div className="font-mono text-3xl font-bold text-[#0B1C30]">
            {loading ? "…" : auctions.length}
          </div>
          <span className="font-body text-xs text-[#5D5E61] font-medium">Gateway Database Records</span>
        </div>

        <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-6 shadow-sm space-y-2">
          <span className="font-body text-xs font-semibold text-[#005F54] uppercase tracking-wider">
            Live Active Ratio
          </span>
          <div className="font-mono text-3xl font-bold text-[#00453D]">
            {loading
              ? "…"
              : auctions.length > 0
              ? `${Math.round((liveCount / auctions.length) * 100)}%`
              : "0%"}
          </div>
          <span className="font-body text-xs text-[#005F54] font-medium">{liveCount} live right now</span>
        </div>

        <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-6 shadow-sm space-y-2">
          <span className="font-body text-xs font-semibold text-[#0B1C30] uppercase tracking-wider">
            Settled Matches Volume
          </span>
          <div className="font-mono text-3xl font-bold text-[#0B1C30]">
            {loading ? "…" : formatCurrency(totalVolume)}
          </div>
          <span className="font-body text-xs text-[#5D5E61] font-medium">{matches.length} matched trades</span>
        </div>

        <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-6 shadow-sm space-y-2">
          <span className="font-body text-xs font-semibold text-[#6F7976] uppercase tracking-wider">
            Scheduled Pipeline
          </span>
          <div className="font-mono text-3xl font-bold text-[#0B1C30]">
            {loading ? "…" : scheduledCount}
          </div>
          <span className="font-body text-xs text-[#5D5E61] font-medium">Awaiting opening countdown</span>
        </div>
      </div>

      {/* Distribution Bars */}
      <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-6 shadow-sm space-y-6">
        <h2 className="font-heading text-lg font-bold text-[#0B1C30]">
          Auction Status Distribution Breakdown
        </h2>

        <div className="space-y-4 font-mono text-xs">
          <div>
            <div className="flex justify-between text-[#3F4946] mb-1 font-body">
              <span>Live Auctions (OPEN)</span>
              <span className="font-bold text-[#00453D] font-mono">{liveCount}</span>
            </div>
            <div className="h-3 w-full rounded-full bg-[#EFF4FF] overflow-hidden">
              <div
                className="h-full bg-[#00453D] transition-all duration-500"
                style={{
                  width: `${auctions.length > 0 ? (liveCount / auctions.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[#3F4946] mb-1 font-body">
              <span>Scheduled Auctions (SCHEDULED)</span>
              <span className="font-bold text-[#0B1C30] font-mono">{scheduledCount}</span>
            </div>
            <div className="h-3 w-full rounded-full bg-[#EFF4FF] overflow-hidden">
              <div
                className="h-full bg-[#005F54] transition-all duration-500"
                style={{
                  width: `${
                    auctions.length > 0 ? (scheduledCount / auctions.length) * 100 : 0
                  }%`,
                }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[#3F4946] mb-1 font-body">
              <span>Closed & Finalized Auctions (CLOSED/MATCHED)</span>
              <span className="font-bold text-[#5D5E61] font-mono">{closedCount}</span>
            </div>
            <div className="h-3 w-full rounded-full bg-[#EFF4FF] overflow-hidden">
              <div
                className="h-full bg-[#5D5E61] transition-all duration-500"
                style={{
                  width: `${auctions.length > 0 ? (closedCount / auctions.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
