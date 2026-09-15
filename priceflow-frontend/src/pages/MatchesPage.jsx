import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMatches } from "../api/auctions";
import { ArrowRightIcon } from "../components/ui/icons";
import { formatDate, shortId } from "../utils/formatters";

export default function MatchesPage() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadMatches() {
      setLoading(true);
      setError(null);
      try {
        const res = await getMatches();
        if (!cancelled && Array.isArray(res.data)) {
          setMatches(res.data);
        }
      } catch {
        if (!cancelled) setError("Could not load matches from Gateway.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadMatches();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 space-y-8">
      <div>
        <h1 className="font-heading text-3xl font-extrabold text-[#0B1C30]">
          Matched Trades & Settlements
        </h1>
        <p className="font-body text-sm text-[#5D5E61] mt-1">
          Cleared trade records returned by `GET /matches` from the persistence service.
        </p>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-5 shadow-sm space-y-1">
          <span className="font-body text-xs font-semibold text-[#6F7976] uppercase tracking-wider">
            Total Matches Recorded
          </span>
          <div className="font-mono text-3xl font-bold text-[#0B1C30]">
            {loading ? "…" : matches.length}
          </div>
          <span className="font-body text-[11px] text-[#005F54] font-medium">Cleared Orders</span>
        </div>

        <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-5 shadow-sm space-y-1">
          <span className="font-body text-xs font-semibold text-[#6F7976] uppercase tracking-wider">
            Match Endpoint Status
          </span>
          <div className="font-mono text-xl font-bold text-[#00453D]">
            GET /matches Active
          </div>
          <span className="font-mono text-[11px] text-[#5D5E61] font-medium">Persistence Client Connected</span>
        </div>
      </div>

      {loading && (
        <div className="py-16 text-center font-body text-[#5D5E61] text-xs">
          Loading trade matches from gateway…
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-[#BEC9C5] bg-rose-50 p-6 text-center font-body text-xs font-semibold text-[#BA1A1A]">
          {error}
        </div>
      )}

      {!loading && !error && matches.length === 0 && (
        <div className="rounded-lg border border-dashed border-[#BEC9C5] bg-[#FFFFFF] p-12 text-center text-[#5D5E61] space-y-3 font-body">
          <p className="text-sm font-semibold text-[#0B1C30]">No matched trades recorded in gateway database yet.</p>
          <p className="text-xs text-[#6F7976]">
            Matches are created when live auctions reach closing time and bids execute.
          </p>
        </div>
      )}

      {!loading && !error && matches.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] shadow-sm">
          <table className="w-full text-left font-body text-xs text-[#3F4946]">
            <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono border-b border-[#E2E2E5]">
              <tr>
                <th className="px-4 py-3.5">Match ID</th>
                <th className="px-4 py-3.5">Item / Auction ID</th>
                <th className="px-4 py-3.5">Winning Bid ID</th>
                <th className="px-4 py-3.5">Execution Time</th>
                <th className="px-4 py-3.5 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E2E5] font-mono">
              {matches.map((m, idx) => {
                const matchId = m.match_id || m.id || `M-${idx + 1}`;
                const itemId = m.item_id || m.auction_id || "—";
                const bidId = m.winning_bid_id || "—";
                const time = formatDate(m.matched_at);

                return (
                  <tr key={matchId} className="hover:bg-[#EFF4FF] transition-colors">
                    <td className="px-4 py-4 font-bold text-[#0B1C30]">
                      #{shortId(matchId, 8)}
                    </td>
                    <td className="px-4 py-4 text-[#3F4946]">
                      #{shortId(itemId, 8)}
                    </td>
                    <td className="px-4 py-4 text-[#5D5E61]">
                      {shortId(bidId, 8)}
                    </td>
                    <td className="px-4 py-4 font-body text-[#3F4946]">
                      {time}
                    </td>
                    <td className="px-4 py-4 text-right font-body">
                      {itemId !== "—" ? (
                        <Link
                          to={`/auctions/${itemId}`}
                          className="inline-flex items-center gap-1 rounded bg-[#00453D] px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Auction <ArrowRightIcon width={12} height={12} />
                        </Link>
                      ) : (
                        <span className="text-[#6F7976]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
