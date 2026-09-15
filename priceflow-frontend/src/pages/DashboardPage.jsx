import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAuctions, getUpcomingAuctions, getMatches } from "../api/auctions";
import AuctionCard from "../components/auction/AuctionCard";
import StatusBadge from "../components/ui/StatusBadge";
import {
  TrendingUpIcon,
  ClockIcon,
  PlusIcon,
  ArrowRightIcon,
  ShieldCheckIcon,
} from "../components/ui/icons";
import { formatDate, formatCurrency, shortId } from "../utils/formatters";

function DashboardThumbnail({ src, title, id }) {
  const [error, setError] = useState(false);

  useEffect(() => {
    setError(false);
  }, [src]);

  const showImage = Boolean(src) && !error;

  return (
    <div className="h-9 w-9 shrink-0 overflow-hidden rounded bg-gradient-to-br from-[#00453D] to-[#0B1C30] flex items-center justify-center text-white text-[10px] font-bold font-mono">
      {showImage ? (
        <img
          src={src}
          alt={title || "Thumbnail"}
          onError={() => setError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>#{shortId(id, 3)}</span>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const [auctions, setAuctions] = useState([]);
  const [upcomingAuctions, setUpcomingAuctions] = useState([]);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadDashboardData() {
      setLoading(true);
      try {
        const [auctionsRes, upcomingRes, matchesRes] = await Promise.allSettled([
          getAuctions(),
          getUpcomingAuctions(),
          getMatches(),
        ]);

        if (cancelled) return;

        if (auctionsRes.status === "fulfilled" && Array.isArray(auctionsRes.value.data)) {
          setAuctions(auctionsRes.value.data);
        }
        if (upcomingRes.status === "fulfilled" && Array.isArray(upcomingRes.value.data)) {
          setUpcomingAuctions(upcomingRes.value.data);
        }
        if (matchesRes.status === "fulfilled" && Array.isArray(matchesRes.value.data)) {
          setMatches(matchesRes.value.data);
        }
      } catch {
        // handle silently
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDashboardData();
    return () => {
      cancelled = true;
    };
  }, []);

  const openAuctions = auctions.filter((a) => a.status === "OPEN");
  const closedAuctions = auctions.filter((a) => a.status === "CLOSED" || a.status === "MATCHED");

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 space-y-8">
      {/* Top Welcome Card (Screen 1) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 rounded-lg bg-gradient-to-r from-[#00453D] via-[#005F54] to-[#0B1C30] p-8 text-white shadow-md">
        <div className="space-y-2 max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-3 py-1 font-body text-xs font-semibold tracking-wider text-[#8CD6C8] uppercase backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-[#8CD6C8] animate-pulse"></span>
            PriceFlow Gateway Active
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight">
            Auction & Orderbook Dashboard
          </h1>
          <p className="font-body text-sm text-[#8CD6C8]/90">
            Monitor live auctions, track order matching, place instant bids, and view cleared trade settlements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/create-auction"
            className="flex items-center gap-2 rounded-md bg-white px-5 py-2.5 font-body text-xs font-bold text-[#00453D] shadow-sm hover:bg-[#F8F9FF] transition-colors"
          >
            <PlusIcon width={16} height={16} className="text-[#00453D]" />
            Create Auction
          </Link>
          <Link
            to="/auctions"
            className="flex items-center gap-2 rounded-md border border-white/30 bg-white/10 px-5 py-2.5 font-body text-xs font-bold text-white backdrop-blur-md hover:bg-white/20 transition-colors"
          >
            Auction Explorer
            <ArrowRightIcon width={16} height={16} />
          </Link>
        </div>
      </div>

      {/* Metrics Grid Cards (Screen 1) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Metric 1 */}
        <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-[#6F7976]">
            <span className="font-body text-xs font-semibold uppercase tracking-wider">Active Live Auctions</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#EFF4FF] text-[#00453D]">
              <ClockIcon width={18} height={18} />
            </span>
          </div>
          <div className="font-mono text-3xl font-bold text-[#0B1C30]">
            {loading ? "…" : openAuctions.length}
          </div>
          <div className="font-body text-[11px] text-[#005F54] font-medium flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#005F54]"></span>
            {openAuctions.length} accepting bids right now
          </div>
        </div>

        {/* Metric 2 */}
        <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-[#6F7976]">
            <span className="font-body text-xs font-semibold uppercase tracking-wider">Upcoming Auctions</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#E5EEFF] text-[#0B1C30]">
              <ClockIcon width={18} height={18} />
            </span>
          </div>
          <div className="font-mono text-3xl font-bold text-[#0B1C30]">
            {loading ? "…" : upcomingAuctions.length}
          </div>
          <div className="font-body text-[11px] text-[#5D5E61] font-medium">
            Scheduled to start soon
          </div>
        </div>

        {/* Metric 3 */}
        <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-[#6F7976]">
            <span className="font-body text-xs font-semibold uppercase tracking-wider">Matched Trades</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#DCE9FF] text-[#00453D]">
              <TrendingUpIcon width={18} height={18} />
            </span>
          </div>
          <div className="font-mono text-3xl font-bold text-[#0B1C30]">
            {loading ? "…" : matches.length}
          </div>
          <div className="font-body text-[11px] text-[#005F54] font-medium">
            Cleared orderbook executions
          </div>
        </div>

        {/* Metric 4 */}
        <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-5 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-[#6F7976]">
            <span className="font-body text-xs font-semibold uppercase tracking-wider">Total Auctions</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#EFF4FF] text-[#00453D]">
              <ShieldCheckIcon width={18} height={18} />
            </span>
          </div>
          <div className="font-mono text-3xl font-bold text-[#0B1C30]">
            {loading ? "…" : auctions.length}
          </div>
          <div className="font-body text-[11px] text-[#5D5E61] font-medium">
            {closedAuctions.length} finalized auctions
          </div>
        </div>
      </div>

      {/* Featured Live Auctions */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-heading text-xl font-bold text-[#0B1C30]">
              Live & Active Auctions
            </h2>
            <p className="font-body text-xs text-[#5D5E61]">
              Auctions currently accepting bids in real time
            </p>
          </div>
          <Link
            to="/auctions"
            className="font-body text-xs font-semibold text-[#005F54] hover:underline flex items-center gap-1"
          >
            View All ({auctions.length}) <ArrowRightIcon width={14} height={14} />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 animate-pulse rounded-lg bg-[#E2E2E5]" />
            ))}
          </div>
        ) : openAuctions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#BEC9C5] bg-[#FFFFFF] p-8 text-center text-[#5D5E61] space-y-3">
            <p className="font-body text-sm font-semibold text-[#0B1C30]">No live auctions active right now.</p>
            <Link
              to="/create-auction"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#00453D] px-4 py-2 font-body text-xs font-semibold text-white"
            >
              <PlusIcon width={14} height={14} />
              Create the First Auction
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {openAuctions.slice(0, 6).map((auction) => (
              <AuctionCard key={auction.id} auction={auction} />
            ))}
          </div>
        )}
      </section>

      {/* Platform Activity Overview Table */}
      <section className="space-y-4 rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#0B1C30]">
              All Platform Auctions Overview
            </h2>
            <p className="font-body text-xs text-[#5D5E61]">
              Complete listing of live, scheduled, and closed auctions
            </p>
          </div>
          <Link
            to="/auctions"
            className="font-body text-xs font-semibold text-[#005F54] hover:underline"
          >
            View Explorer &rarr;
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-xs text-[#3F4946]">
            <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono border-y border-[#E2E2E5]">
              <tr>
                <th className="px-4 py-3">Auction</th>
                <th className="px-4 py-3">Starting Price</th>
                <th className="px-4 py-3">Seller ID</th>
                <th className="px-4 py-3">Start Date</th>
                <th className="px-4 py-3">Closes Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E2E5] font-mono">
              {auctions.slice(0, 8).map((a) => (
                <tr key={a.id} className="hover:bg-[#EFF4FF] transition-colors">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <DashboardThumbnail src={a.image_url} title={a.title} id={a.id} />
                      <div>
                        <div className="font-body font-bold text-[#0B1C30]">
                          {a.title || `Auction #${shortId(a.id, 8)}`}
                        </div>
                        <div className="font-mono text-[10px] text-[#6F7976]">
                          #{shortId(a.id, 8)}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-bold text-[#00453D]">
                    {formatCurrency(a.starting_price)}
                  </td>
                  <td className="px-4 py-3.5 text-[#5D5E61]">
                    {shortId(a.seller_id, 8)}
                  </td>
                  <td className="px-4 py-3.5 text-[#3F4946] font-body">
                    {formatDate(a.start_at)}
                  </td>
                  <td className="px-4 py-3.5 text-[#3F4946] font-body">
                    {formatDate(a.closes_at)}
                  </td>
                  <td className="px-4 py-3.5 font-body">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="px-4 py-3.5 text-right font-body">
                    <Link
                      to={`/auctions/${a.id}`}
                      className="inline-flex items-center gap-1 rounded border border-[#BEC9C5] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#0B1C30] hover:bg-[#00453D] hover:text-white transition-colors"
                    >
                      View <ArrowRightIcon width={12} height={12} />
                    </Link>
                  </td>
                </tr>
              ))}
              {auctions.length === 0 && !loading && (
                <tr>
                  <td colSpan="7" className="px-4 py-8 text-center text-[#6F7976] font-body">
                    No auctions available in gateway database.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
