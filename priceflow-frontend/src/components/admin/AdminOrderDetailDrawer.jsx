import React, { useEffect, useState, useCallback } from "react";
import { formatCurrency, formatDate, shortId, formatUserDisplay } from "../../utils/formatters";
import { getAdminOrder, getAdminOrderDispute } from "../../api/orders";
import { getAdminAuctionEscrow } from "../../api/auctions";
import {
  ShieldCheckIcon,
  PackageIcon,
  UserIcon,
  AlertTriangleIcon,
  ExternalLinkIcon,
  ClockIcon,
  MapPinIcon,
} from "../ui/icons";

export default function AdminOrderDetailDrawer({
  order,
  isOpen,
  onClose,
  onNavigateDispute,
  users = [],
  auctions = [],
}) {
  const [detailedOrder, setDetailedOrder] = useState(order);
  const [dispute, setDispute] = useState(null);
  const [escrow, setEscrow] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // ESC key listener & body scroll lock
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  // Fetch full live order details, dispute info, and escrow info on drawer open
  const fetchOrderDetails = useCallback(async (orderObj) => {
    if (!orderObj) return;
    const orderId = orderObj.order_id || orderObj.id;
    if (!orderId) return;

    setLoading(true);
    setError(null);
    setDispute(null);
    setEscrow(null);

    try {
      // 1. Fetch live order details
      let currentOrder = orderObj;
      try {
        const orderRes = await getAdminOrder(orderId);
        if (orderRes?.data) {
          currentOrder = orderRes.data;
          setDetailedOrder(orderRes.data);
        }
      } catch (err) {
        console.warn("Could not fetch detailed order, using snapshot:", err);
      }

      // 2. Fetch dispute if available (404 is valid "no dispute" state)
      try {
        const disputeRes = await getAdminOrderDispute(orderId);
        if (disputeRes?.data && (disputeRes.data.dispute_id || disputeRes.data.reason || disputeRes.data.status)) {
          setDispute(disputeRes.data);
        }
      } catch (err) {
        // No dispute exists — normal expected state
        setDispute(null);
      }

      // 3. Fetch escrow via auction relationship if auction_id exists (404 is valid "pending" state)
      const auctionId = currentOrder.auction_id || orderObj.auction_id;
      if (auctionId) {
        try {
          const escrowRes = await getAdminAuctionEscrow(auctionId);
          if (escrowRes?.data && (escrowRes.data.escrow_id || escrowRes.data.status)) {
            setEscrow(escrowRes.data);
          }
        } catch (err) {
          // Escrow record not created yet — normal expected state
          setEscrow(null);
        }
      }
    } catch (err) {
      console.error("Error loading order drawer details:", err);
      setError(err?.response?.data?.error || "Failed to load complete order details from backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && order) {
      setDetailedOrder(order);
      fetchOrderDetails(order);
    }
  }, [isOpen, order, fetchOrderDetails]);

  if (!isOpen || !order) return null;

  // Resolved order data (merging prop snapshot and fresh API response)
  const currentOrder = detailedOrder || order;

  // Extract order values safely
  const orderIdRaw = currentOrder.order_id || currentOrder.id || "—";
  const formattedOrderId = orderIdRaw.startsWith("#") ? orderIdRaw : `#${orderIdRaw}`;
  const matchId = currentOrder.match_id || "";
  const formattedMatchId = matchId ? (matchId.startsWith("#") ? matchId : `#${matchId}`) : "—";
  const auctionId = currentOrder.auction_id || "";

  const status = (currentOrder.status || "CONFIRMED").toUpperCase();
  const derivedEscrowStatus = status === "COMPLETED" ? "SETTLED" : (status === "CANCELLED" ? "REFUNDED" : (status === "SHIPPED" ? "PROTECTED" : (status === "CONFIRMED" ? "HELD" : (status === "DISPUTED" ? "FROZEN" : "HELD"))));
  const escrowStatus = (escrow?.status || currentOrder.escrow_status || derivedEscrowStatus).toUpperCase();
  const isDisputed = Boolean(dispute) || currentOrder.is_disputed || status === "DISPUTED" || escrowStatus === "FROZEN";

  const hammerPrice = Number(currentOrder.amount || 0);
  const platformFee = hammerPrice * 0.02;
  const sellerPayout = Math.max(0, hammerPrice - platformFee);

  // Match buyer and seller from live user state if available
  const matchedBuyer = users?.find((u) => (u.id || u.user_id) === currentOrder.buyer_id);
  const buyerName = matchedBuyer ? formatUserDisplay(matchedBuyer) : (currentOrder.buyer_id ? `Buyer (${shortId(currentOrder.buyer_id, 8)})` : "—");
  const buyerUsername = matchedBuyer?.username ? `@${matchedBuyer.username.replace(/^@/, '')}` : (currentOrder.buyer_id ? `ID: ${shortId(currentOrder.buyer_id, 12)}` : "—");
  const buyerAddress = currentOrder.shipping_address || "Pending buyer address submission";

  const matchedSeller = users?.find((u) => (u.id || u.user_id) === currentOrder.seller_id);
  const sellerName = matchedSeller ? formatUserDisplay(matchedSeller) : (currentOrder.seller_id ? `Seller (${shortId(currentOrder.seller_id, 8)})` : "—");
  const sellerUsername = matchedSeller?.username ? `@${matchedSeller.username.replace(/^@/, '')}` : (currentOrder.seller_id ? `ID: ${shortId(currentOrder.seller_id, 12)}` : "—");
  const sellerAddress = currentOrder.seller_address || (matchedSeller?.email ? `Contact: ${matchedSeller.email}` : "Standard Verified Seller Hub");

  // Matched auction
  const matchedAuction = auctions?.find((a) => (a.id || a.auction_id) === currentOrder.auction_id);
  const auctionTitle = matchedAuction?.title || currentOrder.auction_title || (auctionId ? `Auction #${shortId(auctionId, 8)}` : "Marketplace Order");
  const auctionImage = matchedAuction?.image_url || currentOrder.image_url;

  // Shipping details
  const carrier = currentOrder.carrier || "Not assigned yet";
  const trackingNum = currentOrder.tracking_number || "Not generated yet";
  const shippedDate = currentOrder.shipped_at;
  const estDelivery = currentOrder.delivered_at;
  const createdAt = currentOrder.created_at;
  const updatedAt = currentOrder.updated_at;

  // Step state detection for Lifecycle Audit
  const isShippedOrHigher = Boolean(shippedDate) || ["SHIPPED", "DELIVERED", "COMPLETED"].includes(status);
  const isDeliveredOrHigher = Boolean(estDelivery) || ["DELIVERED", "COMPLETED"].includes(status);
  const isCompleted = status === "COMPLETED";

  return (
    <div className="fixed inset-0 z-50 flex justify-end transition-opacity duration-300">
      {/* 1. Backdrop Overlay */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* 2. Slide-In Right Panel */}
      <div className="relative z-10 flex h-full w-full max-w-2xl sm:max-w-xl md:max-w-[640px] lg:max-w-[700px] flex-col bg-white shadow-2xl transition-transform duration-300 font-body overflow-y-auto border-l border-[#E2E2E5]">
        
        {/* DRAWER TOP HEADER */}
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E2E2E5] bg-white/95 px-6 py-4 backdrop-blur-md">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-lg font-extrabold text-[#00453D]">
                {formattedOrderId}
              </span>
              {matchId && (
                <>
                  <span className="text-xs text-[#6F7976]">·</span>
                  <span className="font-mono text-xs font-semibold text-[#5D5E61]">
                    Match {formattedMatchId}
                  </span>
                </>
              )}
              
              {/* Order Status Badge */}
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase tracking-wider ${
                status === "CONFIRMED"
                  ? "bg-[#EFF4FF] text-[#00453D] border border-[#BEC9C5]"
                  : status === "SHIPPED"
                  ? "bg-[#DCE9FF] text-[#00453D] border border-[#00453D]"
                  : status === "DELIVERED"
                  ? "bg-[#0D9488] text-white"
                  : status === "COMPLETED"
                  ? "bg-[#00453D] text-white"
                  : status === "DISPUTED"
                  ? "bg-[#FDF2F2] text-[#BA1A1A] border border-[#F8B4B4]"
                  : status === "CANCELLED"
                  ? "bg-[#F8F9FF] text-[#94A3B8] border border-[#CBD5E1]"
                  : "bg-[#F8F9FF] text-[#6F7976]"
              }`}>
                {status}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#5D5E61] mt-1 font-body">
              <span>Created on {createdAt ? formatDate(createdAt) : "—"}</span>
              {updatedAt && (
                <>
                  <span>·</span>
                  <span>Updated {formatDate(updatedAt)}</span>
                </>
              )}
              {loading && <span className="text-[#00453D] font-semibold animate-pulse">(Refreshing...)</span>}
            </div>
          </div>

          {/* Right Escrow Badge + Close X Button */}
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-2.5 py-1 font-mono text-[10px] font-bold text-[#00453D]">
              <ShieldCheckIcon width={13} height={13} className="text-[#00453D]" />
              {escrow ? `Escrow ${escrowStatus}` : "Escrow Custody"}
            </span>

            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E2E5] bg-[#F8F9FF] text-[#5D5E61] hover:bg-[#E2E8F0] hover:text-[#0B1C30] transition-colors"
              aria-label="Close drawer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* DRAWER BODY CONTENT */}
        <div className="p-6 space-y-5 text-xs text-[#3F4946]">

          {/* ERROR ALERT IF DETAIL FAILED */}
          {error && (
            <div className="rounded-xl border border-[#F8B4B4] bg-[#FDF2F2] p-3.5 text-xs text-[#BA1A1A] flex items-center justify-between">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => fetchOrderDetails(order)}
                className="underline font-bold hover:text-black ml-2"
              >
                Retry
              </button>
            </div>
          )}

          {/* DISPUTE WARNING BANNER (IF DISPUTED OR DISPUTE RECORD FOUND) */}
          {isDisputed && (
            <div className="rounded-xl border border-[#F8B4B4] bg-[#FDF2F2] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[#BA1A1A]">
              <div className="flex items-start gap-3">
                <AlertTriangleIcon width={20} height={20} className="shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <h4 className="font-heading font-bold text-xs">DISPUTE ACTIVE {dispute?.dispute_id ? `(#${shortId(dispute.dispute_id, 8)})` : ""}</h4>
                  <p className="text-[11px] text-[#BA1A1A]/90">
                    {dispute?.reason ? `Reason: ${dispute.reason}` : "This order requires administrator review and dispute resolution."}
                  </p>
                  {dispute?.description && (
                    <p className="text-[10px] text-[#BA1A1A]/80 italic">
                      "{dispute.description}"
                    </p>
                  )}
                  {dispute?.status && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded bg-white text-[10px] font-mono font-bold uppercase border border-[#F8B4B4]">
                      Status: {dispute.status}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateDispute && onNavigateDispute(orderIdRaw)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#BA1A1A] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#961313] transition-colors shrink-0 shadow-xs self-start sm:self-center"
              >
                <span>View Dispute</span>
                <ExternalLinkIcon width={12} height={12} />
              </button>
            </div>
          )}

          {/* SECTION 1: AUCTION ASSET */}
          <div className="rounded-xl border border-[#E2E2E5] bg-[#F8F9FF] p-4 space-y-2">
            <div className="flex items-center justify-between font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
              <span>AUCTION ASSET</span>
              {auctionId && <span className="text-[#00453D]">ID: {shortId(auctionId, 10)}</span>}
            </div>
            <div className="flex items-start gap-3.5">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#E2E8F0] border border-[#CBD5E1] flex items-center justify-center">
                {auctionImage ? (
                  <img src={auctionImage} alt={auctionTitle} className="h-full w-full object-cover" />
                ) : (
                  <PackageIcon width={24} height={24} className="text-[#00453D]" />
                )}
              </div>
              <div className="space-y-1">
                <h3 className="font-heading text-sm font-bold text-[#0B1C30]">
                  {auctionTitle}
                </h3>
                <div className="flex items-center gap-3 font-mono text-xs text-[#3F4946]">
                  <span>Amount: <strong className="text-[#0B1C30] font-extrabold">{formatCurrency(hammerPrice)}</strong></span>
                  <span>·</span>
                  <span>Currency: <strong className="text-[#00453D] font-bold">{currentOrder.currency || "INR"}</strong></span>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 2 & 3: BUYER & SELLER INFORMATION GRID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* BUYER CARD */}
            <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 space-y-2 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-2">
                <span className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                  BUYER INFORMATION
                </span>
                <ShieldCheckIcon width={14} height={14} className="text-[#00453D]" />
              </div>
              <div>
                <h4 className="font-heading font-bold text-xs text-[#0B1C30]">{buyerName}</h4>
                <p className="font-mono text-[11px] text-[#6F7976]">{buyerUsername}</p>
              </div>
              <div className="space-y-1 pt-1 text-[11px] text-[#5D5E61]">
                <div className="flex items-start gap-1.5">
                  <MapPinIcon width={13} height={13} className="text-[#6F7976] shrink-0 mt-0.5" />
                  <span className="break-words">{buyerAddress}</span>
                </div>
                {currentOrder.buyer_id && (
                  <div className="font-mono text-[10px] text-[#6F7976]">
                    Buyer ID: {currentOrder.buyer_id}
                  </div>
                )}
              </div>
            </div>

            {/* SELLER CARD */}
            <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 space-y-2 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-2">
                <span className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                  SELLER INFORMATION
                </span>
                <UserIcon width={14} height={14} className="text-[#00453D]" />
              </div>
              <div>
                <h4 className="font-heading font-bold text-xs text-[#0B1C30]">{sellerName}</h4>
                <p className="font-mono text-[11px] text-[#6F7976]">{sellerUsername}</p>
              </div>
              <div className="space-y-1 pt-1 text-[11px] text-[#5D5E61]">
                <div className="flex items-start gap-1.5">
                  <MapPinIcon width={13} height={13} className="text-[#6F7976] shrink-0 mt-0.5" />
                  <span className="break-words">{sellerAddress}</span>
                </div>
                {currentOrder.seller_id && (
                  <div className="font-mono text-[10px] text-[#6F7976]">
                    Seller ID: {currentOrder.seller_id}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 4: CARRIER TRACKING INFORMATION */}
          <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-2">
              <div className="flex items-center gap-2">
                <span className="text-sm">🚚</span>
                <h4 className="font-heading font-bold text-xs text-[#0B1C30]">Carrier Tracking Information</h4>
              </div>
              <span className="font-mono text-xs font-bold text-[#00453D]">{carrier}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
              <div>
                <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase block">Tracking No.</span>
                <span className="font-mono font-bold text-[#0B1C30] text-xs">{trackingNum}</span>
              </div>
              <div>
                <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase block">Shipped Date</span>
                <span className="font-body text-[#3F4946]">{shippedDate ? formatDate(shippedDate).split(",")[0] : "Pending"}</span>
              </div>
              <div>
                <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase block">Delivery Date</span>
                <span className="font-body text-[#3F4946]">{estDelivery ? formatDate(estDelivery).split(",")[0] : "Pending"}</span>
              </div>
              <div>
                <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase block">Carrier Status</span>
                <span className="font-mono font-bold text-[#00453D]">
                  {isDeliveredOrHigher ? "Delivered" : isShippedOrHigher ? "In Transit" : "Pending Pickup"}
                </span>
              </div>
            </div>
          </div>

          {/* SECTION 5: SETTLEMENT & CUSTODY BREAKDOWN */}
          <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-2.5">
              <h4 className="font-heading font-bold text-xs text-[#0B1C30]">Settlement & Custody Breakdown</h4>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#00453D] bg-[#EBF7F5] border border-[#C6E4DF] px-2 py-0.5 rounded-md">
                {escrow ? `ESCROW: ${escrowStatus}` : "ESCROW PROTECTED"}
              </span>
            </div>

            <div className="space-y-2 text-xs font-body">
              <div className="flex justify-between text-[#3F4946]">
                <span>Order Total Amount:</span>
                <span className="font-mono font-bold text-[#0B1C30]">{formatCurrency(hammerPrice)}</span>
              </div>
              <div className="flex justify-between text-[#5D5E61]">
                <span>Platform Fee (2.0%):</span>
                <span className="font-mono font-semibold text-[#BA1A1A]">- {formatCurrency(platformFee)}</span>
              </div>

              <div className="border-t border-dashed border-[#E2E2E5] pt-2 flex justify-between items-center">
                <span className="font-heading font-bold text-xs text-[#0B1C30]">Seller Net Payout Release:</span>
                <span className="font-mono text-base font-extrabold text-[#00453D]">{formatCurrency(sellerPayout)}</span>
              </div>
            </div>

            {escrow?.escrow_id && (
              <div className="pt-2 border-t border-[#E2E2E5] flex items-center justify-between text-[11px] font-mono text-[#6F7976]">
                <span>Escrow ID: {shortId(escrow.escrow_id, 12)}</span>
                <span className="text-[#00453D] font-bold">Status: {escrow.status || escrowStatus}</span>
              </div>
            )}

            <p className="text-[10px] text-[#6F7976] font-body italic pt-1 border-t border-[#E2E2E5]">
              * Funds strictly quarantined in nodal escrow. Automatically unlocks 5 days post confirmed buyer inspection if no dispute is lodged.
            </p>
          </div>

          {/* SECTION 6: ORDER LIFECYCLE AUDIT (TIMELINE) */}
          <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 space-y-3 shadow-xs">
            <h4 className="font-heading font-bold text-xs text-[#0B1C30] border-b border-[#E2E2E5] pb-2">
              Order Lifecycle Audit
            </h4>

            <div className="relative pl-6 space-y-4 font-body text-xs before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#E2E8F0]">
              
              {/* Step 1: Auction Won & Invoiced */}
              <div className="relative">
                <span className="absolute -left-6 top-0.5 h-4 w-4 rounded-full bg-[#00453D] text-white flex items-center justify-center text-[9px] font-bold">✓</span>
                <div className="flex justify-between items-start">
                  <div>
                    <h5 className="font-bold text-[#0B1C30]">Auction Match & Order Created</h5>
                    <p className="text-[11px] text-[#5D5E61]">Order initiated for buyer {buyerUsername}</p>
                  </div>
                  <span className="font-mono text-[10px] text-[#6F7976]">{createdAt ? formatDate(createdAt).split(",")[0] : "—"}</span>
                </div>
              </div>

              {/* Step 2: Escrow Funded & Confirmed */}
              <div className="relative">
                <span className="absolute -left-6 top-0.5 h-4 w-4 rounded-full bg-[#00453D] text-white flex items-center justify-center text-[9px] font-bold">✓</span>
                <div className="flex justify-between items-start">
                  <div>
                    <h5 className="font-bold text-[#0B1C30]">Escrow Funded & Order Confirmed</h5>
                    <p className="text-[11px] text-[#5D5E61]">{formatCurrency(hammerPrice)} ring-fenced in custodial lock</p>
                  </div>
                  <span className="font-mono text-[10px] text-[#6F7976]">{createdAt ? formatDate(createdAt).split(",")[0] : "—"}</span>
                </div>
              </div>

              {/* Step 3: Dispatched by Seller */}
              <div className="relative">
                <span className={`absolute -left-6 top-0.5 h-4 w-4 rounded-full flex items-center justify-center text-[9px] font-bold ${
                  isShippedOrHigher ? "bg-[#00453D] text-white" : "border-2 border-[#CBD5E1] bg-white text-[#CBD5E1]"
                }`}>
                  {isShippedOrHigher ? "✓" : "○"}
                </span>
                <div className="flex justify-between items-start">
                  <div>
                    <h5 className={`font-bold ${isShippedOrHigher ? "text-[#0B1C30]" : "text-[#94A3B8]"}`}>Dispatched by Seller</h5>
                    <p className="text-[11px] text-[#5D5E61]">
                      {shippedDate ? `Carrier pickup completed by ${carrier}` : "Pending carrier dispatch"}
                    </p>
                  </div>
                  <span className="font-mono text-[10px] text-[#6F7976]">
                    {shippedDate ? formatDate(shippedDate).split(",")[0] : "Pending"}
                  </span>
                </div>
              </div>

              {/* Step 4: Buyer Physical Delivery */}
              <div className="relative">
                <span className={`absolute -left-6 top-0.5 h-4 w-4 rounded-full flex items-center justify-center text-[9px] font-bold ${
                  isDeliveredOrHigher ? "bg-[#00453D] text-white" : "border-2 border-[#CBD5E1] bg-white text-[#CBD5E1]"
                }`}>
                  {isDeliveredOrHigher ? "✓" : "○"}
                </span>
                <div className="flex justify-between items-start">
                  <div>
                    <h5 className={`font-bold ${isDeliveredOrHigher ? "text-[#0B1C30]" : "text-[#94A3B8]"}`}>Buyer Physical Delivery</h5>
                    <p className="text-[11px] text-[#5D5E61]">
                      {estDelivery ? "Delivery recorded with OTP authentication" : "Awaiting carrier delivery"}
                    </p>
                  </div>
                  <span className="font-mono text-[10px] text-[#6F7976]">
                    {estDelivery ? formatDate(estDelivery).split(",")[0] : "Pending"}
                  </span>
                </div>
              </div>

              {/* Step 5: Protection Inspection Window */}
              <div className="relative">
                <span className={`absolute -left-6 top-0.5 h-4 w-4 rounded-full flex items-center justify-center text-[9px] font-bold ${
                  isCompleted ? "bg-[#00453D] text-white" : "border-2 border-[#CBD5E1] bg-white text-[#CBD5E1]"
                }`}>
                  {isCompleted ? "✓" : "○"}
                </span>
                <div className="flex justify-between items-start">
                  <div>
                    <h5 className={`font-bold ${isCompleted ? "text-[#0B1C30]" : "text-[#94A3B8]"}`}>Inspection & Protection Window</h5>
                    <p className="text-[11px] text-[#5D5E61]">5-day buyer inspection period</p>
                  </div>
                  <span className="font-mono text-[10px] text-[#6F7976]">
                    {isCompleted ? "Concluded" : (isDeliveredOrHigher ? "Active" : "Pending")}
                  </span>
                </div>
              </div>

              {/* Step 6: Settlement Release */}
              <div className="relative">
                <span className={`absolute -left-6 top-0.5 h-4 w-4 rounded-full flex items-center justify-center text-[9px] font-bold ${
                  isCompleted ? "bg-[#00453D] text-white" : "border-2 border-[#CBD5E1] bg-white text-[#CBD5E1]"
                }`}>
                  {isCompleted ? "✓" : "○"}
                </span>
                <div className="flex justify-between items-start">
                  <div>
                    <h5 className={`font-bold ${isCompleted ? "text-[#0B1C30]" : "text-[#94A3B8]"}`}>Settlement Release</h5>
                    <p className="text-[11px] text-[#5D5E61]">Seller payout {formatCurrency(sellerPayout)} cleared</p>
                  </div>
                  <span className="font-mono text-[10px] text-[#6F7976]">
                    {isCompleted ? (updatedAt ? formatDate(updatedAt).split(",")[0] : "Completed") : "Locked"}
                  </span>
                </div>
              </div>

            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
