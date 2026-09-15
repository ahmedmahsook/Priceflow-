import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAuction } from "../api/auctions";
import AuctionCard from "../components/auction/AuctionCard";
import { HeartIcon } from "../components/ui/icons";

export default function WatchlistPage() {
  const [watchlistIds, setWatchlistIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("priceflow_watchlist") || "[]");
    } catch {
      return [];
    }
  });

  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function fetchWatchlistAuctions() {
      if (watchlistIds.length === 0) {
        setAuctions([]);
        return;
      }

      setLoading(true);
      const results = [];
      for (const id of watchlistIds) {
        try {
          const res = await getAuction(id);
          if (res.data) results.push(res.data);
        } catch {
          // ignore deleted
        }
      }

      if (!cancelled) {
        setAuctions(results);
        setLoading(false);
      }
    }

    fetchWatchlistAuctions();
    return () => {
      cancelled = true;
    };
  }, [watchlistIds]);

  function clearWatchlist() {
    localStorage.removeItem("priceflow_watchlist");
    setWatchlistIds([]);
    setAuctions([]);
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-3xl font-extrabold text-[#0B1C30]">
            My Watchlist
          </h1>
          <p className="font-body text-sm text-[#5D5E61] mt-1">
            Auctions you have saved for fast access and status updates.
          </p>
        </div>

        {watchlistIds.length > 0 && (
          <button
            type="button"
            onClick={clearWatchlist}
            className="font-body text-xs font-semibold text-[#BA1A1A] underline hover:text-[#93000A]"
          >
            Clear Watchlist
          </button>
        )}
      </div>

      {loading && (
        <div className="py-16 text-center font-body text-[#5D5E61] text-xs">
          Loading saved auctions…
        </div>
      )}

      {!loading && auctions.length === 0 && (
        <div className="rounded-lg border border-dashed border-[#BEC9C5] bg-[#FFFFFF] p-12 text-center text-[#5D5E61] space-y-3 font-body">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EFF4FF] text-[#00453D]">
            <HeartIcon width={24} height={24} />
          </div>
          <p className="text-base font-semibold text-[#0B1C30]">Your watchlist is empty.</p>
          <p className="text-xs text-[#6F7976]">
            Browse auctions in the explorer and save auctions to keep track of closing timers.
          </p>
          <Link
            to="/auctions"
            className="inline-flex items-center gap-1 rounded-md bg-[#00453D] px-4 py-2 text-xs font-bold text-white"
          >
            Browse Explorer
          </Link>
        </div>
      )}

      {!loading && auctions.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {auctions.map((auction) => (
            <AuctionCard key={auction.id} auction={auction} />
          ))}
        </div>
      )}
    </div>
  );
}
