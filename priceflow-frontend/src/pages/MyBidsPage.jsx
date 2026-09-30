import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAuctions, getTopBid } from "../api/auctions";
import { getOrderByAuction } from "../api/orders";
import { useAuth } from "../hooks/useAuth";
import StatusBadge from "../components/ui/StatusBadge";
import { ArrowRightIcon, PackageIcon } from "../components/ui/icons";
import { formatDate, formatCurrency, shortId } from "../utils/formatters";

function BidThumbnail({ src, title }) {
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
        <PackageIcon width={16} height={16} className="text-white/80" />
      )}
    </div>
  );
}

export default function MyBidsPage() {
  const { user } = useAuth();
  const [bidsList, setBidsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("ALL");

  useEffect(() => {
    let cancelled = false;

    async function loadUserBids() {
      setLoading(true);
      try {
        const res = await getAuctions();
        if (cancelled || !Array.isArray(res.data)) return;

        const userBids = [];
        for (const auction of res.data) {
          try {
            const topRes = await getTopBid(auction.id);
            if (topRes.data && user && topRes.data.bidder_id === user.id) {
              let order = null;
              const status = (auction.status || "").toUpperCase();
              if (status === "CLOSED" || status === "MATCHED") {
                try {
                  const orderRes = await getOrderByAuction(auction.id);
                  if (orderRes?.data?.order_id) {
                    order = orderRes.data;
                  }
                } catch {
                  // Order not created yet or 404
                }
              }

              userBids.push({
                auction,
                topBid: topRes.data,
                order,
              });
            }
          } catch {
            // no top bid
          }
        }

        if (!cancelled) setBidsList(userBids);
      } catch {
        if (!cancelled) setBidsList([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadUserBids();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const filteredBids = bidsList.filter((item) => {
    const status = (item.auction.status || "").toUpperCase();
    if (activeTab === "WINNING") return status === "OPEN";
    if (activeTab === "WON") return status === "CLOSED" || status === "MATCHED";
    return true;
  });

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-extrabold text-[#0B1C30]">
          My Bids & Bidding History
        </h1>
        <p className="font-body text-sm text-[#5D5E61] mt-1">
          Tracking live auctions where your account holds the current top bid.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E2E2E5] pb-3">
        {[
          { key: "ALL", label: `Active Top Bids (${bidsList.length})` },
          { key: "WINNING", label: "Live Auctions" },
          { key: "WON", label: "Matched & Closed" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-3 py-1.5 font-body text-xs font-semibold rounded-md transition-colors ${
              activeTab === tab.key
                ? "bg-[#00453D] text-white shadow-sm"
                : "bg-[#EFF4FF] text-[#3F4946] hover:bg-[#E5EEFF]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {!user && (
        <div className="rounded-lg border border-[#BEC9C5] bg-[#E5EEFF] p-6 text-center space-y-3 font-body">
          <p className="text-xs font-semibold text-[#0B1C30]">
            Sign in to track live auctions where you hold top bids.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center rounded-md bg-[#00453D] px-4 py-2 text-xs font-bold text-white"
          >
            Sign In Now
          </Link>
        </div>
      )}

      {loading && (
        <div className="py-16 text-center font-body text-[#5D5E61] text-xs">
          Checking top bid positions from Gateway…
        </div>
      )}

      {!loading && user && filteredBids.length === 0 && (
        <div className="rounded-lg border border-dashed border-[#BEC9C5] bg-[#FFFFFF] p-12 text-center text-[#5D5E61] space-y-3 font-body">
          <p className="text-sm font-semibold text-[#0B1C30]">No active top bids held.</p>
          <p className="text-xs text-[#6F7976]">
            Place bids on live auctions to see them tracked in real time.
          </p>
          <Link
            to="/auctions"
            className="inline-flex items-center gap-1 rounded-md bg-[#00453D] px-4 py-2 text-xs font-bold text-white"
          >
            Browse Auctions
          </Link>
        </div>
      )}

      {!loading && filteredBids.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] shadow-sm">
          <table className="w-full text-left font-body text-xs text-[#3F4946]">
            <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono border-b border-[#E2E2E5]">
              <tr>
                <th className="px-4 py-3.5">Auction</th>
                <th className="px-4 py-3.5">My Highest Bid</th>
                <th className="px-4 py-3.5">Closing Time</th>
                <th className="px-4 py-3.5">Auction Status</th>
                <th className="px-4 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E2E5] font-mono">
              {filteredBids.map(({ auction, topBid, order }) => {
                const isClosedOrMatched =
                  auction.status === "CLOSED" || auction.status === "MATCHED";

                return (
                  <tr key={auction.id} className="hover:bg-[#EFF4FF] transition-colors">
                    <td className="px-4 py-4 font-bold text-[#0B1C30]">
                      <div className="flex items-center gap-2.5">
                        <BidThumbnail src={auction.image_url} title={auction.title} />
                        <div>
                          <div className="font-body font-bold text-[#0B1C30]">
                            {auction.title || "Marketplace Auction"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 font-bold text-[#00453D]">
                      {formatCurrency(topBid.amount)}
                    </td>
                    <td className="px-4 py-4 font-body text-[#3F4946]">
                      {formatDate(auction.closes_at)}
                    </td>
                    <td className="px-4 py-4 font-body">
                      <div className="flex flex-col gap-1 items-start">
                        <StatusBadge status={auction.status} />
                        {order && (
                          <span className="font-mono text-[10px] font-semibold text-[#00453D] bg-[#EFF4FF] border border-[#BEC9C5] px-1.5 py-0.5 rounded">
                            Order: {order.status}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right font-body">
                      {isClosedOrMatched ? (
                        order?.order_id ? (
                          <Link
                            to={`/orders/${order.order_id}`}
                            className="inline-flex items-center gap-1 rounded-md bg-[#00453D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#005F54] transition-colors"
                          >
                            View Order <ArrowRightIcon width={12} height={12} />
                          </Link>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-[#F8F9FF] border border-[#E2E2E5] px-2.5 py-1 text-xs font-semibold text-[#6F7976]">
                            Order Processing
                          </span>
                        )
                      ) : (
                        <Link
                          to={`/auctions/${auction.id}`}
                          className="inline-flex items-center gap-1 rounded-md bg-[#00453D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#005F54] transition-colors"
                        >
                          View <ArrowRightIcon width={12} height={12} />
                        </Link>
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
