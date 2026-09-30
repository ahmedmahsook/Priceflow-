import React, { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { getAuction, getTopBid, getAuctionResult, getAdminAuctionBids } from "../api/auctions";
import { getOrderByAuction } from "../api/orders";
import { getWallet } from "../api/wallet";
import { useNotifications } from "../hooks/useNotifications";
import useCountdown from "../hooks/useCountdown";
import useAuctionWebSocket from "../hooks/useAuctionWebSocket";
import { useAuth } from "../context/AuthContext";
import { AlertCircleIcon } from "../components/ui/icons";
import { formatCurrency } from "../utils/formatters";

import AuctionHeader from "../components/auction/AuctionHeader";
import AuctionImageGallery from "../components/auction/AuctionImageGallery";
import AuctionOverview from "../components/auction/AuctionOverview";
import BiddingPanel from "../components/auction/BiddingPanel";
import WalletReserve from "../components/auction/WalletReserve";
import BidActivityTable from "../components/auction/BidActivityTable";
import ProtectionInfo from "../components/auction/ProtectionInfo";

export default function AuctionDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { fetchUnreadCount } = useNotifications();

  const [auction, setAuction] = useState(null);
  const [topBid, setTopBid] = useState(null);
  const [bids, setBids] = useState([]);
  const [result, setResult] = useState(null);
  const [order, setOrder] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [outbidMessage, setOutbidMessage] = useState(null);

  const loadAuctionDetails = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await getAuction(id);
      setAuction(res.data);

      let currentTop = null;
      try {
        const topRes = await getTopBid(id);
        currentTop = topRes.data;
        setTopBid(topRes.data);
      } catch {
        setTopBid(null);
      }

      // Try loading full bids list (available if admin or fallback to topBid)
      if (user?.is_admin) {
        try {
          const bidsRes = await getAdminAuctionBids(id);
          if (bidsRes.data?.bids && Array.isArray(bidsRes.data.bids)) {
            setBids(bidsRes.data.bids);
          } else if (currentTop) {
            setBids([currentTop]);
          } else {
            setBids([]);
          }
        } catch {
          if (currentTop) {
            setBids([currentTop]);
          } else {
            setBids([]);
          }
        }
      } else {
        if (currentTop) {
          setBids([currentTop]);
        } else {
          setBids([]);
        }
      }

      // Load wallet balance if user is logged in
      if (user) {
        try {
          const walletRes = await getWallet();
          setWallet(walletRes.data);
        } catch {
          setWallet(null);
        }
      }

      const status = (res.data?.status || "").toUpperCase();
      if (status === "CLOSED" || status === "MATCHED") {
        try {
          const resResult = await getAuctionResult(id);
          setResult(resResult.data);
        } catch {
          setResult(null);
        }

        if (status === "MATCHED" && user) {
          try {
            const orderRes = await getOrderByAuction(id);
            if (orderRes?.data && (orderRes.data.order_id || orderRes.data.id)) {
              setOrder(orderRes.data);
            } else {
              setOrder(null);
            }
          } catch {
            setOrder(null);
          }
        } else {
          setOrder(null);
        }
      } else {
        setResult(null);
        setOrder(null);
      }
    } catch {
      setError("Failed to load auction details. It may not exist.");
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    if (id) {
      loadAuctionDetails();
    }
  }, [id, user, loadAuctionDetails]);

  // WebSocket Realtime Events Handler
  const handleWsMessage = useCallback(
    (message) => {
      switch (message.type) {
        case "BID_PLACED":
          const placedBid = {
            id: message.bid?.id || `bid-${Date.now()}`,
            bidder_id: message.bid?.bidder_id,
            bidder_username: message.bid?.bidder_username || message.bid?.username,
            bidder_name: message.bid?.bidder_name || message.bid?.name,
            amount: message.bid?.amount,
            currency: message.bid?.currency || "INR",
            timestamp: message.bid?.timestamp || new Date().toISOString(),
          };
          setTopBid(placedBid);
          setBids((prev) => [placedBid, ...prev.filter((b) => b.id !== placedBid.id)]);
          // Clear outbid message if current user placed the new top bid
          if (String(placedBid.bidder_id) === String(user?.id || user?.user_id)) {
            setOutbidMessage(null);
          }
          break;

        case "BID_CANCELLED":
          setTopBid(
            message.new_top_bid
              ? {
                  id: message.new_top_bid.id,
                  bidder_id: message.new_top_bid.bidder_id,
                  amount: message.new_top_bid.amount,
                  timestamp: new Date().toISOString(),
                }
              : null
          );
          if (message.bid_id) {
            setBids((prev) => prev.filter((b) => b.id !== message.bid_id));
          }
          break;

        case "AUCTION_EXTENDED":
          setAuction((prev) =>
            prev
              ? {
                  ...prev,
                  closes_at: message.closes_at,
                }
              : prev
          );
          break;

        case "OUTBID":
          if (String(message.bid?.bidder_id) === String(user?.id || user?.user_id)) {
            setOutbidMessage(
              `You've been outbid on this listing. New highest bid: ${formatCurrency(
                message.bid?.amount || 0
              )}.`
            );
            fetchUnreadCount();
          }
          break;

        default:
          break;
      }
    },
    [user, fetchUnreadCount]
  );

  useAuctionWebSocket(id, handleWsMessage);

  const closesCountdown = useCountdown(
    auction?.status === "OPEN" ? auction?.closes_at : null
  );

  const startsCountdown = useCountdown(
    auction?.status === "SCHEDULED" ? auction?.start_at : null
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-24 text-center font-body text-[#64748B]">
        <div className="mx-auto h-9 w-9 animate-spin rounded-full border-3 border-[#00453D] border-t-transparent"></div>
        <p className="mt-4 text-xs font-semibold text-[#0B1C30]">Loading auction details…</p>
      </div>
    );
  }

  if (error || !auction) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-16 font-body">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center space-y-4 shadow-xs max-w-md mx-auto">
          <AlertCircleIcon width={36} height={36} className="mx-auto text-rose-600" />
          <p className="text-sm font-bold text-[#0B1C30]">
            {error || "Auction not found."}
          </p>
          <p className="text-xs text-[#64748B]">
            The auction listing may have expired or was removed.
          </p>
          <Link
            to="/auctions"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00453D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#005F54] transition-colors"
          >
            Browse Auctions
          </Link>
        </div>
      </div>
    );
  }

  const currentUserId = String(user?.id || user?.user_id || "");
  const isWinner = Boolean(
    user &&
      order &&
      auction?.status === "MATCHED" &&
      String(order.buyer_id) === currentUserId
  );

  const currentTopAmount = topBid?.amount != null ? Number(topBid.amount) : 0;
  const startingPrice = auction?.starting_price ? Number(auction.starting_price) : 0;
  const minNextBid =
    currentTopAmount > 0 ? currentTopAmount + 1 : startingPrice > 0 ? startingPrice : 1;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 space-y-7">
      {/* 1. Header with Breadcrumb, Title, Seller metadata, Badges */}
      <AuctionHeader
        auction={auction}
        countdown={closesCountdown}
        startsCountdown={startsCountdown}
      />

      {/* 2. Main 2-Column Desktop Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left Column: Product Image Gallery & Description Overview */}
        <div className="lg:col-span-7 space-y-6">
          <AuctionImageGallery
            imageUrl={auction.image_url}
            title={auction.title}
          />

          <AuctionOverview auction={auction} />
        </div>

        {/* Right Column: Bidding Panel & Wallet Reserve */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-18">
          {/* Outbid Alert Banner */}
          {outbidMessage && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900 shadow-xs">
              <AlertCircleIcon width={18} height={18} className="text-amber-600 mt-0.5 shrink-0" />
              <div className="space-y-1">
                <span className="font-bold text-amber-950 block">Outbid Notice</span>
                <p>{outbidMessage}</p>
              </div>
            </div>
          )}

          {/* Primary Bidding Panel Card */}
          <BiddingPanel
            auction={auction}
            topBid={topBid}
            order={order}
            isWinner={isWinner}
            result={result}
            wallet={wallet}
            countdown={closesCountdown}
            startsCountdown={startsCountdown}
            onBidSuccess={loadAuctionDetails}
          />

          {/* Available Wallet Balance Card */}
          <WalletReserve
            wallet={wallet}
            user={user}
            minNextBid={minNextBid}
          />
        </div>
      </div>

      {/* 3. Bid Activity Section (Wide Table) */}
      <BidActivityTable
        bids={bids}
        startingPrice={startingPrice}
        isLive={auction?.status === "OPEN"}
      />

      {/* 4. Protection & Guarantees Section */}
      <ProtectionInfo />
    </div>
  );
}