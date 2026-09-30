import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getAuctions, getUpcomingAuctions } from "../api/auctions";
import { useAuth } from "../hooks/useAuth";
import AuctionFilterBar from "../components/auction/AuctionFilterBar";
import AuctionCard from "../components/auction/AuctionCard";
import StatusBadge from "../components/ui/StatusBadge";
import { ArrowRightIcon, PackageIcon, PlusIcon } from "../components/ui/icons";
import { toDate, formatDate, formatCurrency } from "../utils/formatters";

function TableThumbnail({ src, title }) {
  const [error, setError] = useState(false);

  useEffect(() => {
    setError(false);
  }, [src]);

  const showImage = Boolean(src) && !error;

  return (
    <div className="h-10 w-10 shrink-0 overflow-hidden rounded bg-gradient-to-br from-[#00453D] to-[#0B1C30] flex items-center justify-center text-white text-[10px] font-bold">
      {showImage ? (
        <img
          src={src}
          alt={title || "Thumbnail"}
          onError={() => setError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <PackageIcon width={16} height={16} className="text-white/80" />
      )}
    </div>
  );
}

export default function AuctionListPage({ isMyAuctionsOnly = false }) {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const isMyAuctions = isMyAuctionsOnly || searchParams.get("tab") === "my";

  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState("");
  const [activeStatus, setActiveStatus] = useState("ALL");
  const [sortBy, setSortBy] = useState("newest");
  const [viewMode, setViewMode] = useState("grid");

  const currentUserId = user?.id || user?.user_id;

  const targetEndpoint =
    !isMyAuctions && activeStatus === "SCHEDULED" ? "upcoming" : "all";

  useEffect(() => {
    let cancelled = false;

    async function loadAuctions() {
      setLoading(true);
      setError(null);

      try {
        const response =
          targetEndpoint === "upcoming"
            ? await getUpcomingAuctions()
            : await getAuctions();

        if (!cancelled && Array.isArray(response.data)) {
          setAuctions(response.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadAuctions();

    return () => {
      cancelled = true;
    };
  }, [targetEndpoint]);

  // Base list of auctions for the user if in "My Auctions" mode
  const userCreatedAuctions = useMemo(() => {
    if (!isMyAuctions) return auctions;
    if (!currentUserId) return [];
    return auctions.filter(
      (a) => a.seller_id && String(a.seller_id) === String(currentUserId)
    );
  }, [auctions, isMyAuctions, currentUserId]);

  const filteredAuctions = useMemo(() => {
    let result = isMyAuctions ? userCreatedAuctions : auctions;

    if (activeStatus !== "ALL") {
      result = result.filter((a) => (a.status || "").toUpperCase() === activeStatus);
    }

    const query = search.trim().toLowerCase();

    if (query) {
      result = result.filter((a) => {
        const id = String(a.id ?? "").toLowerCase();
        const sellerId = String(a.seller_id ?? "").toLowerCase();
        const title = String(a.title ?? "").toLowerCase();
        const description = String(a.description ?? "").toLowerCase();

        return (
          id.includes(query) ||
          sellerId.includes(query) ||
          title.includes(query) ||
          description.includes(query)
        );
      });
    }

    const sorted = [...result];

    if (sortBy === "newest") {
      sorted.sort((a, b) => {
        const timeA = toDate(a.created_at || a.start_at)?.getTime() ?? 0;
        const timeB = toDate(b.created_at || b.start_at)?.getTime() ?? 0;
        return timeB - timeA;
      });
    } else if (sortBy === "oldest") {
      sorted.sort((a, b) => {
        const timeA =
          toDate(a.created_at || a.start_at)?.getTime() ?? Infinity;
        const timeB =
          toDate(b.created_at || b.start_at)?.getTime() ?? Infinity;
        return timeA - timeB;
      });
    } else if (sortBy === "closing-soon") {
      sorted.sort((a, b) => {
        const timeA = toDate(a.closes_at)?.getTime() ?? Infinity;
        const timeB = toDate(b.closes_at)?.getTime() ?? Infinity;
        return timeA - timeB;
      });
    }

    return sorted;
  }, [auctions, userCreatedAuctions, isMyAuctions, activeStatus, search, sortBy]);

  const hasActiveFilters =
    activeStatus !== "ALL" ||
    search.trim() !== "" ||
    sortBy !== "newest";

  function handleClearFilters() {
    setActiveStatus("ALL");
    setSearch("");
    setSortBy("newest");
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-extrabold text-[#0B1C30]">
            {isMyAuctions ? "My Auctions" : "Auction Explorer"}
          </h1>

          <p className="font-body text-sm text-[#5D5E61] mt-1">
            {isMyAuctions
              ? "Manage, track, and monitor all auctions created by your account."
              : "Browse, filter, and track live, upcoming, and closed auctions in real time."}
          </p>
        </div>

        {isMyAuctions && (
          <Link
            to="/create-auction"
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-md bg-[#00453D] px-4 py-2 font-body text-xs font-semibold text-white shadow-xs hover:bg-[#003730] transition-colors"
          >
            <PlusIcon width={14} height={14} />
            Create Auction
          </Link>
        )}
      </div>

      {/* Unauthenticated view for My Auctions */}
      {isMyAuctions && !user && !loading && (
        <div className="rounded-lg border border-[#BEC9C5] bg-[#EFF4FF] p-8 text-center space-y-3 font-body">
          <p className="text-sm font-semibold text-[#0B1C30]">
            Sign in to view and manage your created auctions.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center rounded-md bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#003730] transition-colors"
          >
            Sign In Now
          </Link>
        </div>
      )}

      {/* Filter Bar */}
      {(!isMyAuctions || user) && (
        <AuctionFilterBar
          search={search}
          onSearchChange={setSearch}
          activeStatus={activeStatus}
          onStatusChange={setActiveStatus}
          sortBy={sortBy}
          onSortChange={setSortBy}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onClearFilters={handleClearFilters}
          hasActiveFilters={hasActiveFilters}
        />
      )}

      {/* Loading state */}
      {loading && (
        <div className="py-20 text-center font-body text-[#5D5E61] space-y-3">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#00453D] border-t-transparent"></div>

          <p className="text-xs">
            {isMyAuctions ? "Loading your auctions…" : "Loading auctions from Gateway…"}
          </p>
        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <div className="rounded-lg border border-[#BEC9C5] bg-rose-50 p-8 text-center space-y-4">
          <p className="font-body text-sm font-semibold text-[#BA1A1A]">
            Unable to connect to Gateway.
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-md bg-[#BA1A1A] px-4 py-2 font-body text-xs font-bold text-white hover:bg-[#93000A]"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* Empty states */}
      {!loading && !error && (
        <>
          {/* My Auctions - User has created 0 auctions */}
          {isMyAuctions && user && userCreatedAuctions.length === 0 && (
            <div className="rounded-lg border border-dashed border-[#BEC9C5] bg-[#FFFFFF] p-12 text-center text-[#5D5E61] space-y-3">
              <p className="font-body text-base font-semibold text-[#0B1C30]">
                No auctions yet
              </p>
              <p className="font-body text-xs text-[#6F7976]">
                Create your first auction and start selling.
              </p>
              <div className="pt-2">
                <Link
                  to="/create-auction"
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#00453D] px-4 py-2 font-body text-xs font-semibold text-white hover:bg-[#003730] transition-colors"
                >
                  <PlusIcon width={14} height={14} />
                  Create Auction
                </Link>
              </div>
            </div>
          )}

          {/* My Auctions - User has auctions, but filter matches 0 */}
          {isMyAuctions && user && userCreatedAuctions.length > 0 && filteredAuctions.length === 0 && (
            <div className="rounded-lg border border-dashed border-[#BEC9C5] bg-[#FFFFFF] p-12 text-center text-[#5D5E61] space-y-3">
              <p className="font-body text-base font-semibold text-[#0B1C30]">
                No auctions match your selected status or search filter.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="font-body text-xs font-bold text-[#005F54] underline hover:text-[#00453D]"
                >
                  Clear Filters
                </button>
              )}
            </div>
          )}

          {/* General Explorer - 0 auctions found */}
          {!isMyAuctions && filteredAuctions.length === 0 && (
            <div className="rounded-lg border border-dashed border-[#BEC9C5] bg-[#FFFFFF] p-12 text-center text-[#5D5E61] space-y-3">
              <p className="font-body text-base font-semibold text-[#0B1C30]">
                {auctions.length === 0
                  ? "No auctions found in database."
                  : "No auctions match your selected status or search filter."}
              </p>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="font-body text-xs font-bold text-[#005F54] underline hover:text-[#00453D]"
                >
                  Clear Filters
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* View Modes */}
      {!loading && !error && filteredAuctions.length > 0 && (
        <>
          {/* Grid View */}
          {viewMode === "grid" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredAuctions.map((auction) => (
                <AuctionCard key={auction.id} auction={auction} />
              ))}
            </div>
          ) : (
            /* List View */
            <div className="overflow-x-auto rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] shadow-sm">
              <table className="w-full text-left font-body text-xs text-[#3F4946]">
                <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono border-b border-[#E2E2E5]">
                  <tr>
                    <th className="px-4 py-3.5">Auction</th>
                    <th className="px-4 py-3.5">Starting Price</th>
                    <th className="px-4 py-3.5">Seller</th>
                    <th className="px-4 py-3.5">Start Date</th>
                    <th className="px-4 py-3.5">Closing Date</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E2E2E5] font-mono">
                  {filteredAuctions.map((a) => (
                    <tr key={a.id} className="hover:bg-[#EFF4FF] transition-colors">
                      {/* Auction Thumbnail & Title */}
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <TableThumbnail src={a.image_url} title={a.title} />
                          <div>
                            <div className="font-body font-bold text-[#0B1C30]">
                              {a.title || "Marketplace Auction"}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Starting Price */}
                      <td className="px-4 py-4 font-mono font-bold text-[#00453D]">
                        {formatCurrency(a.starting_price)}
                      </td>

                      {/* Seller */}
                      <td className="px-4 py-4 font-body text-[#5D5E61]">
                        {a.seller_username
                          ? (a.seller_username.startsWith("@") ? a.seller_username : `@${a.seller_username}`)
                          : a.seller_name || "Verified Seller"}
                      </td>

                      {/* Start Date */}
                      <td className="px-4 py-4 text-[#3F4946] font-body">
                        {formatDate(a.start_at)}
                      </td>

                      {/* Closing Date */}
                      <td className="px-4 py-4 text-[#3F4946] font-body">
                        {formatDate(a.closes_at)}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-4 font-body">
                        <StatusBadge status={a.status} />
                      </td>

                      {/* Action */}
                      <td className="px-4 py-4 text-right font-body">
                        <Link
                          to={`/auctions/${a.id}`}
                          className="inline-flex items-center gap-1 rounded-md bg-[#00453D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#005F54] transition-colors"
                        >
                          View
                          <ArrowRightIcon width={12} height={12} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}