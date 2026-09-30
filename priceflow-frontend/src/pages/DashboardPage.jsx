import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAuctions, getTopBid } from "../api/auctions";
import useCountdown from "../hooks/useCountdown";
import { formatCurrency, formatUserDisplay, formatTimeAgo } from "../utils/formatters";
import {
  GavelIcon,
  ArrowRightIcon,
  SearchIcon,
  ShieldCheckIcon,
  CheckCircleIcon,
  ZapIcon,
  ClockIcon,
  PackageIcon,
  AlertCircleIcon,
} from "../components/ui/icons";

function AuctionImage({ src, alt, className = "" }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={alt || "Auction item"}
        onError={() => setImgError(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#00453D] to-[#0B1C30] p-4 text-white">
      <div className="flex flex-col items-center justify-center space-y-1.5 text-center">
        <PackageIcon width={28} height={28} className="text-white/80" />
        <span className="font-heading text-[11px] font-bold uppercase tracking-wider text-white/90">
          PriceFlow Marketplace
        </span>
      </div>
    </div>
  );
}

function HeroFeaturedCard({ auction, topBid, loading }) {
  const countdown = useCountdown(auction?.closes_at);

  if (loading) {
    return (
      <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-sm animate-pulse space-y-4">
        <div className="aspect-[16/11] w-full rounded bg-slate-200" />
        <div className="h-4 w-24 rounded bg-slate-200" />
        <div className="h-6 w-3/4 rounded bg-slate-200" />
        <div className="h-4 w-1/2 rounded bg-slate-200" />
        <div className="h-10 w-full rounded bg-slate-200" />
      </div>
    );
  }

  if (!auction) {
    return (
      <div className="overflow-hidden rounded-lg border border-dashed border-[#BEC9C5] bg-white p-8 shadow-sm text-center space-y-4">
        <div className="flex h-12 w-12 mx-auto items-center justify-center rounded-full bg-[#EFF4FF] text-[#00453D]">
          <ClockIcon width={24} height={24} />
        </div>
        <div>
          <h3 className="font-heading text-base font-bold text-[#0B1C30]">
            No live auctions right now.
          </h3>
          <p className="mt-1 font-body text-xs text-[#64748B]">
            Browse scheduled listings or create a new auction to start bidding.
          </p>
        </div>
        <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
          <Link
            to="/auctions"
            className="rounded-md bg-[#00453D] px-4 py-2 font-body text-xs font-semibold text-white hover:bg-[#003730] transition-colors"
          >
            Explore Auctions
          </Link>
          <Link
            to="/create-auction"
            className="rounded-md border border-[#E2E8F0] bg-white px-4 py-2 font-body text-xs font-semibold text-[#0B1C30] hover:bg-slate-50 transition-colors"
          >
            Create Auction
          </Link>
        </div>
      </div>
    );
  }

  const price = topBid?.amount !== undefined ? topBid.amount : auction.starting_price;
  const isExpired = countdown.isPast;

  return (
    <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-sm transition-all hover:shadow-md">
      {/* Product Image */}
      <div className="relative aspect-[16/11] w-full overflow-hidden bg-slate-100">
        <AuctionImage src={auction.image_url} alt={auction.title} />
      </div>

      {/* Card Info */}
      <div className="p-5 sm:p-6 space-y-4">
        {/* Top meta row */}
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF4FF] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#005F54] border border-[#DCE9FF]">
            <span className={`h-1.5 w-1.5 rounded-full ${isExpired ? "bg-amber-500" : "bg-[#005F54] animate-pulse"}`} />
            {isExpired ? "CLOSING" : "LIVE"}
          </span>

          <span className="font-mono text-[11px] font-semibold text-[#64748B]">
            {isExpired ? "AUCTION ENDING" : `ENDS IN ${countdown.digitalLabel || countdown.label}`}
          </span>
        </div>

        {/* Title & Metadata */}
        <div>
          <h3 className="font-heading text-base sm:text-lg font-bold text-[#0B1C30] line-clamp-1">
            {auction.title || "Marketplace Auction"}
          </h3>
          <p className="mt-1 font-body text-xs text-[#64748B]">
            {auction.seller_username
              ? (auction.seller_username.startsWith("@") ? auction.seller_username : `@${auction.seller_username}`)
              : auction.seller_name || "Verified Seller"} • Verified Authentication
          </p>
        </div>

        {/* Price display */}
        <div className="pt-1 flex items-baseline justify-between">
          <span className="font-mono text-[10px] font-bold text-[#64748B] uppercase tracking-wider">
            {topBid?.amount !== undefined ? "CURRENT HIGHEST BID" : "STARTING PRICE"}
          </span>
          <span className="font-mono text-xl sm:text-2xl font-bold text-[#0B1C30]">
            {formatCurrency(price)}
          </span>
        </div>

        {/* Place Bid Button */}
        <Link
          to={`/auctions/${auction.id}`}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-[#00453D] py-2.5 font-body text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-[#003730] transition-colors"
        >
          <GavelIcon width={15} height={15} />
          Place Bid
        </Link>
      </div>
    </div>
  );
}

function LiveGridCard({ auction, topBid }) {
  const countdown = useCountdown(auction?.closes_at);
  const isExpired = countdown.isPast;
  const price = topBid?.amount !== undefined ? topBid.amount : auction?.starting_price;

  const timeLeftDisplay = isExpired
    ? "Closing..."
    : (countdown.hours !== undefined
        ? `${String(countdown.hours).padStart(2, "0")}h ${String(countdown.minutes).padStart(2, "0")}m`
        : countdown.label);

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xs transition-all hover:border-[#BEC9C5] hover:shadow-md">
      {/* Product Image Container */}
      <div className="relative aspect-[16/11] w-full overflow-hidden bg-slate-100">
        <AuctionImage
          src={auction.image_url}
          alt={auction.title}
          className="transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2 py-0.5 font-mono text-[10px] font-bold text-[#005F54] shadow-xs backdrop-blur-xs">
            <span className={`h-1.5 w-1.5 rounded-full ${isExpired ? "bg-amber-500" : "bg-[#005F54] animate-pulse"}`} />
            {isExpired ? "CLOSING" : "LIVE"}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
        <div>
          <h3 className="font-heading text-sm sm:text-base font-bold text-[#0B1C30] line-clamp-1 group-hover:text-[#00453D] transition-colors">
            {auction.title || "Marketplace Auction"}
          </h3>
          <p className="mt-1 font-body text-xs text-[#64748B] truncate">
            {auction.seller_username
              ? (auction.seller_username.startsWith("@") ? auction.seller_username : `@${auction.seller_username}`)
              : auction.seller_name || "Verified Listing"}
          </p>
        </div>

        {/* Pricing & Timing */}
        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
          <div>
            <span className="block font-mono text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">
              {topBid?.amount !== undefined ? "CURRENT BID" : "STARTING"}
            </span>
            <span className="font-mono text-sm sm:text-base font-bold text-[#0B1C30]">
              {formatCurrency(price)}
            </span>
          </div>

          <div className="text-right">
            <span className="block font-mono text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">
              TIME LEFT
            </span>
            <span className="font-mono text-xs sm:text-sm font-semibold text-[#0B1C30]">
              {timeLeftDisplay}
            </span>
          </div>
        </div>

        {/* Action Button */}
        <Link
          to={`/auctions/${auction.id}`}
          className="block w-full rounded-md bg-[#EFF4FF] py-2 text-center font-body text-xs font-semibold text-[#00453D] hover:bg-[#DCE9FF] transition-colors"
        >
          View Auction
        </Link>
      </div>
    </article>
  );
}

export default function DashboardPage() {
  const [auctions, setAuctions] = useState([]);
  const [topBidsMap, setTopBidsMap] = useState({});
  const [featuredAuctionBids, setFeaturedAuctionBids] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadAuctionsData() {
      setLoading(true);
      setApiError(false);

      try {
        const res = await getAuctions();
        if (cancelled) return;

        if (res && Array.isArray(res.data)) {
          setAuctions(res.data);

          const openList = res.data.filter((a) => (a.status || "").toUpperCase() === "OPEN");

          // Fetch real top bids for live open auctions
          const topBidPromises = openList.slice(0, 4).map(async (auc) => {
            try {
              const tbRes = await getTopBid(auc.id);
              return { id: auc.id, topBid: tbRes.data };
            } catch {
              return { id: auc.id, topBid: null };
            }
          });

          const results = await Promise.allSettled(topBidPromises);
          if (cancelled) return;

          const map = {};
          results.forEach((r) => {
            if (r.status === "fulfilled" && r.value?.id) {
              map[r.value.id] = r.value.topBid;
            }
          });
          setTopBidsMap(map);

          // If a featured live auction exists, show top bid if available
          if (openList.length > 0) {
            const featId = openList[0].id;
            if (map[featId]) {
              setFeaturedAuctionBids([map[featId]]);
            }
          }
        }
      } catch {
        if (!cancelled) setApiError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadAuctionsData();
    return () => {
      cancelled = true;
    };
  }, []);

  const openAuctions = auctions.filter((a) => (a.status || "").toUpperCase() === "OPEN");
  const featuredAuction = openAuctions.length > 0 ? openAuctions[0] : null;
  const liveGridAuctions = openAuctions.slice(0, 3);
  const featuredTopBid = featuredAuction ? topBidsMap[featuredAuction.id] : null;

  return (
    <div className="w-full bg-[#FFFFFF] font-body text-[#3F4946]">
      {/* 2. HERO SECTION */}
      <section className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-16">
          {/* Left Column */}
          <div className="space-y-6 lg:col-span-7">
            {/* Small eyebrow */}
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-widest text-[#00453D]">
              <span className="h-2 w-2 rounded-xs bg-[#00453D]" />
              LIVE AUCTION MARKETPLACE
            </div>

            {/* Main headline */}
            <h1 className="font-heading text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-tight text-[#0B1C30] leading-[1.12]">
              Bid on what you want.<br />
              <span className="text-[#00453D]">Win what you love.</span>
            </h1>

            {/* Supporting text */}
            <p className="max-w-xl font-body text-base text-[#5D5E61] leading-relaxed">
              Discover live auctions, place real-time bids, and secure your winning purchase with PriceFlow.
            </p>

            {/* Buttons */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/auctions"
                className="rounded-md bg-[#00453D] px-6 py-3 font-body text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-[#003730] transition-colors"
              >
                Explore Auctions
              </Link>
              <Link
                to="/create-auction"
                className="rounded-md border border-[#E2E8F0] bg-white px-6 py-3 font-body text-xs sm:text-sm font-semibold text-[#0B1C30] shadow-xs hover:bg-[#F8F9FF] hover:border-[#BEC9C5] transition-colors"
              >
                Create Auction
              </Link>
            </div>

            {/* Trust indicators */}
            <div className="flex flex-wrap items-center gap-4 pt-4 font-mono text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#005F54]" />
                LIVE BIDDING
              </span>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#005F54]" />
                SECURE ESCROW
              </span>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#005F54]" />
                REAL-TIME UPDATES
              </span>
            </div>
          </div>

          {/* Right Column: Featured Auction Card */}
          <div className="lg:col-span-5">
            <HeroFeaturedCard
              auction={featuredAuction}
              topBid={featuredTopBid}
              loading={loading}
            />
          </div>
        </div>
      </section>

      {/* 3. LIVE AUCTIONS SECTION */}
      <section id="live-auctions" className="border-y border-[#E2E8F0] bg-[#EFF4FF] py-16 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1280px] space-y-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#005F54]">
                LIVE NOW
              </span>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1C30] mt-1">
                Auctions happening now
              </h2>
            </div>

            <Link
              to="/auctions"
              className="inline-flex items-center gap-1.5 font-body text-xs sm:text-sm font-semibold text-[#0B1C30] hover:text-[#00453D] transition-colors"
            >
              View All Auctions <ArrowRightIcon width={14} height={14} />
            </Link>
          </div>

          {/* Dynamic Content */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white p-4 space-y-3 animate-pulse">
                  <div className="aspect-[16/11] w-full rounded bg-slate-200" />
                  <div className="h-4 w-3/4 rounded bg-slate-200" />
                  <div className="h-3 w-1/2 rounded bg-slate-200" />
                  <div className="h-8 w-full rounded bg-slate-200" />
                </div>
              ))}
            </div>
          ) : apiError ? (
            <div className="rounded-lg border border-dashed border-[#BEC9C5] bg-white p-8 text-center space-y-2">
              <AlertCircleIcon width={20} height={20} className="mx-auto text-amber-600" />
              <p className="font-body text-xs text-[#64748B]">Unable to load active live auctions at this moment.</p>
              <Link to="/auctions" className="inline-block text-xs font-semibold text-[#00453D] hover:underline">
                Explore Auction Directory &rarr;
              </Link>
            </div>
          ) : liveGridAuctions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#BEC9C5] bg-white p-10 text-center space-y-3">
              <ClockIcon width={24} height={24} className="mx-auto text-[#64748B]" />
              <div>
                <h3 className="font-heading text-base font-bold text-[#0B1C30]">
                  No live auctions active right now.
                </h3>
                <p className="mt-1 font-body text-xs text-[#64748B]">
                  Check the auction explorer for upcoming auctions or list an item for sale.
                </p>
              </div>
              <div className="pt-2 flex justify-center gap-3">
                <Link
                  to="/auctions"
                  className="rounded-md bg-[#00453D] px-4 py-2 font-body text-xs font-semibold text-white hover:bg-[#003730] transition-colors"
                >
                  View All Listings
                </Link>
                <Link
                  to="/create-auction"
                  className="rounded-md border border-[#E2E8F0] bg-white px-4 py-2 font-body text-xs font-semibold text-[#0B1C30] hover:bg-slate-50 transition-colors"
                >
                  Create an Auction
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {liveGridAuctions.map((auction) => (
                <LiveGridCard
                  key={auction.id}
                  auction={auction}
                  topBid={topBidsMap[auction.id]}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. HOW PRICEFLOW WORKS */}
      <section id="how-it-works" className="bg-white py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1280px] space-y-12">
          {/* Centered Heading */}
          <div className="text-center space-y-2 max-w-xl mx-auto">
            <h2 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B1C30]">
              How PriceFlow works
            </h2>
            <p className="font-body text-sm text-[#64748B]">
              A secure, high-integrity marketplace engineered for authentic goods.
            </p>
          </div>

          {/* 3 Step Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-[1120px] mx-auto">
            {/* Card 01 */}
            <div className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-xs transition-shadow hover:shadow-sm">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-[#94A3B8]">01</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded bg-[#EFF4FF] text-[#00453D]">
                    <SearchIcon width={16} height={16} />
                  </div>
                </div>

                <div>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#005F54]">
                    DISCOVER
                  </span>
                  <h3 className="font-heading text-base font-bold text-[#0B1C30] mt-1">
                    Browse live auctions.
                  </h3>
                  <p className="mt-2 font-body text-xs text-[#64748B] leading-relaxed">
                    Explore verified listings authenticated by independent specialists before any bidding commences.
                  </p>
                </div>
              </div>
            </div>

            {/* Card 02 */}
            <div className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-xs transition-shadow hover:shadow-sm">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-[#94A3B8]">02</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded bg-[#EFF4FF] text-[#00453D]">
                    <GavelIcon width={16} height={16} />
                  </div>
                </div>

                <div>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#005F54]">
                    BID
                  </span>
                  <h3 className="font-heading text-base font-bold text-[#0B1C30] mt-1">
                    Compete in real-time.
                  </h3>
                  <p className="mt-2 font-body text-xs text-[#64748B] leading-relaxed">
                    Experience sub-second bid updates, transparent increments, and immediate notifications.
                  </p>
                </div>
              </div>
            </div>

            {/* Card 03 */}
            <div className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-xs transition-shadow hover:shadow-sm">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold text-[#94A3B8]">03</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded bg-[#EFF4FF] text-[#00453D]">
                    <ShieldCheckIcon width={16} height={16} />
                  </div>
                </div>

                <div>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#005F54]">
                    WIN
                  </span>
                  <h3 className="font-heading text-base font-bold text-[#0B1C30] mt-1">
                    Complete your purchase securely.
                  </h3>
                  <p className="mt-2 font-body text-xs text-[#64748B] leading-relaxed">
                    Funds remain safeguarded in third-party escrow until you receive and verify the item.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. REAL-TIME BIDDING SECTION */}
      <section className="border-y border-[#E2E8F0] bg-[#EFF4FF] py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1280px]">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
            {/* Left: Live Feed Showcase Card */}
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-sm">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 bg-white">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#005F54]">
                    <span className="h-2 w-2 rounded-full bg-[#005F54] animate-pulse" />
                    LIVE FEED
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#64748B]">
                    {featuredAuction ? "AUCTION ACTIVE" : "ORDERBOOK READY"}
                  </span>
                </div>

                {/* Main Lot Banner */}
                <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8F9FF] px-5 py-3.5">
                  <div>
                    <span className="block font-mono text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">
                      MAIN LOT
                    </span>
                    <span className="font-heading text-xs sm:text-sm font-bold text-[#0B1C30] truncate max-w-[200px] sm:max-w-[260px] block">
                      {featuredAuction?.title || "Real-Time Auction Engine"}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block font-mono text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">
                      CURRENT BID
                    </span>
                    <span className="font-mono text-base font-extrabold text-[#00453D]">
                      {featuredAuction
                        ? formatCurrency(featuredTopBid?.amount !== undefined ? featuredTopBid.amount : featuredAuction.starting_price)
                        : "—"}
                    </span>
                  </div>
                </div>

                {/* Live Feed Rows */}
                <div className="divide-y divide-slate-100 p-2 font-mono text-xs min-h-[140px] flex flex-col justify-center">
                  {featuredAuctionBids.length > 0 ? (
                    featuredAuctionBids.map((bid, bIndex) => {
                      const isTop = bIndex === 0;
                      return (
                        <div
                          key={bid.id || bIndex}
                          className={`flex items-center justify-between rounded px-3 py-2.5 ${isTop ? "bg-[#EFF4FF]" : ""}`}
                        >
                          <div className="flex items-center gap-3">
                            <span className={`font-bold ${isTop ? "text-[#0B1C30]" : "text-[#475569]"}`}>
                              {formatUserDisplay(bid.bidder_username || bid.bidder_id || "Bidder")}
                            </span>
                            <span className={`font-bold ${isTop ? "text-[#00453D]" : "text-[#475569]"}`}>
                              {formatCurrency(bid.amount || bid.price)}
                            </span>
                            <span className="text-[11px] text-[#94A3B8]">
                              {formatTimeAgo(bid.created_at || bid.timestamp)}
                            </span>
                          </div>
                          {isTop ? (
                            <span className="rounded bg-[#00453D] px-2 py-0.5 text-[9px] font-bold text-white tracking-wider">
                              HIGHEST BID
                            </span>
                          ) : (
                            <span className="rounded border border-[#E2E8F0] bg-slate-50 px-2 py-0.5 text-[9px] font-medium text-[#64748B]">
                              OUTBID
                            </span>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="px-4 py-6 text-center space-y-1">
                      <p className="font-body text-xs font-semibold text-[#0B1C30]">
                        {featuredAuction ? "Awaiting first bid placement on this auction." : "Real-time WebSocket Gateway active."}
                      </p>
                      <p className="font-body text-[11px] text-[#64748B]">
                        Sub-second price updates propagate instantly via WebSocket broadcast.
                      </p>
                    </div>
                  )}
                </div>

                {/* Footer status */}
                <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-2.5 font-mono text-[11px] text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#00453D]">
                    <ZapIcon width={13} height={13} className="text-[#005F54]" />
                    LOW-LATENCY MATCHING
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live WebSocket sync
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Feature Description */}
            <div className="space-y-6 lg:col-span-6">
              <div>
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#005F54]">
                  REAL-TIME BIDDING
                </span>
                <h2 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B1C30] mt-1">
                  Every bid happens live.
                </h2>
                <p className="mt-2 font-body text-sm text-[#5D5E61] leading-relaxed">
                  See bids as they happen, respond instantly, and never miss the moment an auction changes.
                </p>
              </div>

              {/* 3 Value Points */}
              <div className="space-y-4 pt-2">
                <div className="flex items-start gap-3">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#DCE9FF] text-[#00453D] mt-0.5">
                    <CheckCircleIcon width={14} height={14} />
                  </div>
                  <div>
                    <h4 className="font-heading text-sm font-bold text-[#0B1C30]">
                      Transparent Proxy Increments
                    </h4>
                    <p className="mt-0.5 font-body text-xs text-[#64748B]">
                      System executes bids automatically up to your maximum reserve ceiling.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#DCE9FF] text-[#00453D] mt-0.5">
                    <CheckCircleIcon width={14} height={14} />
                  </div>
                  <div>
                    <h4 className="font-heading text-sm font-bold text-[#0B1C30]">
                      Instant Outbid Notifications
                    </h4>
                    <p className="mt-0.5 font-body text-xs text-[#64748B]">
                      Receive immediate browser and push updates the second you are challenged.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#DCE9FF] text-[#00453D] mt-0.5">
                    <CheckCircleIcon width={14} height={14} />
                  </div>
                  <div>
                    <h4 className="font-heading text-sm font-bold text-[#0B1C30]">
                      Anti-Sniping Clock Extensions
                    </h4>
                    <p className="mt-0.5 font-body text-xs text-[#64748B]">
                      Last-second bids automatically extend the auction to ensure honest fairness.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. SELLER CTA SECTION */}
      <section className="bg-[#00453D] py-20 px-4 sm:px-6 lg:px-8 text-white">
        <div className="mx-auto max-w-[800px] text-center space-y-6">
          <h2 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Have something worth<br />bidding on?
          </h2>

          <p className="max-w-xl mx-auto font-body text-sm sm:text-base text-white/80 leading-relaxed">
            Create an auction and let the market determine its value with transparent discovery.
          </p>

          <div className="pt-2">
            <Link
              to="/create-auction"
              className="inline-block rounded-md bg-white px-7 py-3 font-body text-xs sm:text-sm font-bold text-[#00453D] shadow-sm hover:bg-[#F8F9FF] transition-colors"
            >
              Create an Auction
            </Link>
          </div>
        </div>
      </section>

      {/* 7. FINAL CTA */}
      <section className="bg-white py-20 px-4 sm:px-6 lg:px-8 text-center">
        <div className="mx-auto max-w-[600px] space-y-6">
          <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B1C30]">
            Ready to start bidding?
          </h2>

          <div>
            <Link
              to="/auctions"
              className="inline-block rounded-md bg-[#00453D] px-7 py-3 font-body text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-[#003730] transition-colors"
            >
              Explore Auctions
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
