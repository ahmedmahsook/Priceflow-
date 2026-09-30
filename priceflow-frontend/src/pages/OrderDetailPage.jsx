import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import {
  getOrder,
  getEscrowByAuction,
  markShipped,
  markDelivered,
  confirmReceipt,
  createDispute,
  confirmOrder,
} from "../api/orders";
import { getAuction } from "../api/auctions";
import { formatDate, formatCurrency, toDate, shortId } from "../utils/formatters";
import {
  ShieldCheckIcon,
  LockIcon,
  ArrowLeftIcon,
  ExternalLinkIcon,
  HelpCircleIcon,
  AlertTriangleIcon,
  MapPinIcon,
  CopyIcon,
  PackageIcon,
  CheckCircleIcon,
  ClockIcon,
  InfoIcon,
  MessageSquareIcon,
} from "../components/ui/icons";

export default function OrderDetailPage() {
  const { id: orderId } = useParams();
  const { user } = useAuth();

  const [order, setOrder] = useState(null);
  const [auction, setAuction] = useState(null);
  const [escrow, setEscrow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Action states
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);
  const [copiedTracking, setCopiedTracking] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState(false);

  // Buyer Confirm Order / Address Form state
  const [buyerFullName, setBuyerFullName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [buyerAddress, setBuyerAddress] = useState("");
  const [buyerCity, setBuyerCity] = useState("");
  const [buyerState, setBuyerState] = useState("");
  const [buyerPostalCode, setBuyerPostalCode] = useState("");
  const [buyerCountry, setBuyerCountry] = useState("India");
  const [addressSubmitting, setAddressSubmitting] = useState(false);
  const [addressError, setAddressError] = useState(null);

  // Seller Shipment Form state
  const [shipCarrier, setShipCarrier] = useState("");
  const [shipTrackingNo, setShipTrackingNo] = useState("");

  // Dispute modal state
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeReason, setDisputeReason] = useState("Not as Described");
  const [disputeDescription, setDisputeDescription] = useState("");
  const [disputeSubmitting, setDisputeSubmitting] = useState(false);
  const [disputeError, setDisputeError] = useState(null);

  // Real-time tick for countdown calculation
  const [currentTime, setCurrentTime] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const fetchAllData = useCallback(async () => {
    if (!orderId) return;
    try {
      const orderRes = await getOrder(orderId);
      const orderData = orderRes?.data || orderRes;
      setOrder(orderData);

      if (orderData?.auction_id) {
        const [auctionRes, escrowRes] = await Promise.allSettled([
          getAuction(orderData.auction_id),
          getEscrowByAuction(orderData.auction_id),
        ]);

        if (auctionRes.status === "fulfilled" && auctionRes.value?.data) {
          setAuction(auctionRes.value.data);
        }
        if (escrowRes.status === "fulfilled" && escrowRes.value?.data) {
          setEscrow(escrowRes.value.data);
        }
      }
    } catch (err) {
      console.error("Error loading order details:", err);
      const status = err?.response?.status;
      if (status === 401 || status === 403 || status === 404) {
        setError("You don't have access to this order or it could not be found.");
      } else {
        setError(err?.response?.data?.error || err?.message || "Failed to load order details.");
      }
    }
  }, [orderId]);

  useEffect(() => {
    let isMounted = true;
    const loadInitialData = async () => {
      if (!orderId) return;
      try {
        const orderRes = await getOrder(orderId);
        if (!isMounted) return;
        const orderData = orderRes?.data || orderRes;
        setOrder(orderData);

        if (orderData?.auction_id) {
          const [auctionRes, escrowRes] = await Promise.allSettled([
            getAuction(orderData.auction_id),
            getEscrowByAuction(orderData.auction_id),
          ]);
          if (!isMounted) return;
          if (auctionRes.status === "fulfilled" && auctionRes.value?.data) {
            setAuction(auctionRes.value.data);
          }
          if (escrowRes.status === "fulfilled" && escrowRes.value?.data) {
            setEscrow(escrowRes.value.data);
          }
        }
      } catch (err) {
        if (!isMounted) return;
        console.error("Error loading order details:", err);
        const status = err?.response?.status;
        if (status === 401 || status === 403 || status === 404) {
          setError("You don't have access to this order or it could not be found.");
        } else {
          setError(err?.response?.data?.error || err?.message || "Failed to load order details.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadInitialData();
    return () => {
      isMounted = false;
    };
  }, [orderId]);

  // Auto-polling for real-time status transitions (e.g. dispute/refund resolutions)
  useEffect(() => {
    const isTerminalState =
      order?.status === "COMPLETED" ||
      order?.status === "REFUNDED" ||
      order?.status === "CANCELLED" ||
      escrow?.status === "SETTLED" ||
      escrow?.status === "REFUNDED";

    if (!isTerminalState && orderId) {
      const interval = setInterval(() => {
        fetchAllData();
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [fetchAllData, order?.status, escrow?.status, orderId]);

  useEffect(() => {
    const handleFocus = () => {
      fetchAllData();
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [fetchAllData]);

  // Handle Buyer Confirm Order / Shipping Address
  const handleConfirmAddress = async (e) => {
    if (e) e.preventDefault();
    if (
      !buyerFullName.trim() ||
      !buyerPhone.trim() ||
      !buyerAddress.trim() ||
      !buyerCity.trim() ||
      !buyerState.trim() ||
      !buyerPostalCode.trim() ||
      !buyerCountry.trim()
    ) {
      setAddressError("Please fill in all address fields.");
      return;
    }

    const formattedAddress = `${buyerFullName.trim()}\nPhone: ${buyerPhone.trim()}\n${buyerAddress.trim()}\n${buyerCity.trim()}, ${buyerState.trim()} - ${buyerPostalCode.trim()}\n${buyerCountry.trim()}`;

    setAddressSubmitting(true);
    setAddressError(null);
    setActionMessage(null);
    try {
      await confirmOrder(orderId, formattedAddress);
      setActionMessage({ type: "success", text: "Delivery address confirmed successfully." });
      await fetchAllData();
    } catch (err) {
      const errMsg = err?.response?.data?.error || err?.message || "Failed to confirm delivery address.";
      setAddressError(errMsg);
      setActionMessage({ type: "error", text: errMsg });
    } finally {
      setAddressSubmitting(false);
    }
  };

  // Handle Mark Shipped (Seller Action)
  const handleMarkShipped = async (e) => {
    if (e) e.preventDefault();
    if (!shipCarrier.trim() || !shipTrackingNo.trim()) {
      setActionMessage({ type: "error", text: "Please provide both carrier and tracking number." });
      return;
    }
    setActionLoading(true);
    setActionMessage(null);
    try {
      await markShipped(orderId, {
        carrier: shipCarrier.trim(),
        tracking_number: shipTrackingNo.trim(),
      });
      setActionMessage({ type: "success", text: "Order marked as shipped! Tracking details shared with buyer." });
      setShipCarrier("");
      setShipTrackingNo("");
      await fetchAllData();
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.error || err?.message || "Failed to mark order as shipped." });
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Mark Delivered (Buyer Action)
  const handleMarkDelivered = async () => {
    if (!window.confirm("Confirm that you have received this shipment?")) return;
    setActionLoading(true);
    setActionMessage(null);
    try {
      await markDelivered(orderId);
      setActionMessage({ type: "success", text: "Order marked as delivered! Buyer protection period is now active." });
      await fetchAllData();
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.error || err?.message || "Failed to mark order as delivered." });
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Confirm Receipt (Buyer Action)
  const handleConfirmReceipt = async () => {
    if (!window.confirm("Confirm receipt of the item and release escrow funds to the seller?")) return;
    setActionLoading(true);
    setActionMessage(null);
    try {
      await confirmReceipt(orderId);
      setActionMessage({ type: "success", text: "Receipt confirmed! Escrow funds released to the seller." });
      await fetchAllData();
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.error || err?.message || "Failed to confirm receipt." });
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Submit Dispute
  const handleSubmitDispute = async (e) => {
    if (e) e.preventDefault();
    if (!disputeDescription.trim()) {
      setDisputeError("Please describe the issue in detail.");
      return;
    }
    setDisputeSubmitting(true);
    setDisputeError(null);
    try {
      await createDispute(orderId, {
        reason: disputeReason,
        description: disputeDescription.trim(),
      });
      setShowDisputeModal(false);
      setDisputeDescription("");
      setActionMessage({ type: "success", text: "Dispute submitted successfully. Our escrow team will review the case." });
      await fetchAllData();
    } catch (err) {
      setDisputeError(err?.response?.data?.error || err?.message || "Failed to submit dispute.");
    } finally {
      setDisputeSubmitting(false);
    }
  };

  // Copy helpers
  const handleCopyTracking = (trackingNum) => {
    if (!trackingNum || trackingNum === "Not available" || trackingNum === "Pending") return;
    navigator.clipboard.writeText(trackingNum);
    setCopiedTracking(true);
    setTimeout(() => setCopiedTracking(false), 2000);
  };

  const handleCopyAddress = (addressStr) => {
    if (!addressStr) return;
    navigator.clipboard.writeText(addressStr);
    setCopiedAddress(true);
    setTimeout(() => setCopiedAddress(false), 2000);
  };

  const handleCopyOrderId = (id) => {
    if (!id) return;
    navigator.clipboard.writeText(id);
    setCopiedOrderId(true);
    setTimeout(() => setCopiedOrderId(false), 2000);
  };

  // =========================================================================
  // DERIVED DATA & ROLE CALCULATIONS
  // =========================================================================
  const currentUserId = String(user?.id || user?.user_id || "");
  const isBuyer = Boolean(user && order?.buyer_id && String(order.buyer_id) === currentUserId);
  const isSeller = Boolean(user && order?.seller_id && String(order.seller_id) === currentUserId);

  const orderStatus = (order?.status || "CONFIRMED").toUpperCase();
  const escrowStatus = (escrow?.status || "HELD").toUpperCase();
  const isRefunded = orderStatus === "REFUNDED" || escrowStatus === "REFUNDED";
  const isCancelled = orderStatus === "CANCELLED";
  const isCompleted = orderStatus === "COMPLETED" || escrowStatus === "SETTLED";
  const isDisputed = escrowStatus === "DISPUTED" && !isRefunded;
  const hasShippingAddress = Boolean(order?.shipping_address && order.shipping_address.trim().length > 0);

  const isShippedOrBeyond = (orderStatus === "SHIPPED" || orderStatus === "DELIVERED" || orderStatus === "COMPLETED") && !isRefunded && !isCancelled;
  const isDeliveredOrBeyond = (orderStatus === "DELIVERED" || orderStatus === "COMPLETED") && !isRefunded && !isCancelled;

  // Financial calculations
  const winningAmount = order?.amount != null ? Number(order.amount) : (escrow?.amount != null ? Number(escrow.amount) : null);
  const platformFee = winningAmount != null ? Math.round(winningAmount * 0.02) : null;
  const sellerPayout = winningAmount != null && platformFee != null ? winningAmount - platformFee : null;

  // Telemetry details
  const carrierName = order?.carrier || "Pending assignment";
  const trackingNo = order?.tracking_number || "Not available";
  const shippedDateDisplay = order?.shipped_at ? formatDate(order.shipped_at) : "Pending";
  const deliveredDateDisplay = order?.delivered_at ? formatDate(order.delivered_at) : (isDeliveredOrBeyond ? "Delivered" : "Pending");

  // Counterparties
  const rawAddress = order?.shipping_address || "";
  const addressLines = rawAddress ? rawAddress.split("\n") : [];
  const shippingRecipientName = addressLines[0] && addressLines[0].trim().length > 0 ? addressLines[0].trim() : null;

  const buyerDisplayName = order?.buyer_name || (isBuyer && user?.name ? user.name : (shippingRecipientName || (order?.buyer_username ? (order.buyer_username.startsWith("@") ? order.buyer_username : `@${order.buyer_username}`) : (isBuyer && user?.username ? `@${user.username}` : (order?.buyer_id ? `Buyer (${shortId(order.buyer_id, 8)})` : "Buyer")))));
  const sellerDisplayName = order?.seller_name || auction?.seller_name || (isSeller && user?.name ? user.name : (order?.seller_username ? (order.seller_username.startsWith("@") ? order.seller_username : `@${order.seller_username}`) : (auction?.seller_username ? (auction.seller_username.startsWith("@") ? auction.seller_username : `@${auction.seller_username}`) : (isSeller && user?.username ? `@${user.username}` : (order?.seller_id ? `Seller (${shortId(order.seller_id, 8)})` : "Seller")))));

  const rawSellerUsername = auction?.seller_username || order?.seller_username || (isSeller && user?.username ? user.username : "");
  const sellerUsername = rawSellerUsername ? (rawSellerUsername.startsWith("@") ? rawSellerUsername : `@${rawSellerUsername}`) : (order?.seller_email || "");
  const sellerInitials = (sellerDisplayName || "S")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "S";

  const rawBuyerUsername = order?.buyer_username || (isBuyer && user?.username ? user.username : "");
  const buyerUsername = rawBuyerUsername ? (rawBuyerUsername.startsWith("@") ? rawBuyerUsername : `@${rawBuyerUsername}`) : (order?.buyer_email || "");
  const buyerInitials = (buyerDisplayName || "B")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "B";

  const itemTitle = auction?.title || order?.auction_title || "Auction Item";
  const itemImage = auction?.image_url || auction?.image || null;

  // =========================================================================
  // DYNAMIC BUYER PROTECTION DURATION & COUNTDOWN
  // =========================================================================
  // Support dynamic protection duration from backend (hours, days, or period string/number), fallback to 7 days (168 hours)
  const protectionDurationHours = useMemo(() => {
    if (escrow?.protection_duration_hours != null) return Number(escrow.protection_duration_hours);
    if (escrow?.protection_duration_days != null) return Number(escrow.protection_duration_days) * 24;
    if (escrow?.protection_period_days != null) return Number(escrow.protection_period_days) * 24;
    if (escrow?.protection_period != null) {
      const p = String(escrow.protection_period);
      if (p.endsWith("h")) return parseFloat(p);
      if (p.endsWith("d")) return parseFloat(p) * 24;
      const num = Number(p);
      if (!Number.isNaN(num) && num > 0) return num > 1000 ? Math.round(num / 3600) : num;
    }
    return 168; // 7 days default
  }, [escrow]);

  const protectionDurationDays = Math.round(protectionDurationHours / 24);
  const protectionDurationLabel = protectionDurationHours % 24 === 0
    ? `${protectionDurationDays} DAYS`
    : `${protectionDurationHours} HOURS`;

  const protectionDurationTitle = protectionDurationHours % 24 === 0
    ? `${protectionDurationDays}-Day Buyer Protection`
    : `${protectionDurationHours}-Hour Buyer Protection`;

  const protectionDurationMs = protectionDurationHours * 60 * 60 * 1000;

  // Protection start timestamp
  const protectionStartedDate = useMemo(() => {
    if (escrow?.protection_started_at) return toDate(escrow.protection_started_at);
    if (order?.delivered_at) return toDate(order.delivered_at);
    return null;
  }, [escrow, order]);

  // Protection end timestamp
  const protectionEndDate = useMemo(() => {
    if (!protectionStartedDate) return null;
    return new Date(protectionStartedDate.getTime() + protectionDurationMs);
  }, [protectionStartedDate, protectionDurationMs]);

  // Time remaining calculation
  const protectionRemainingText = useMemo(() => {
    if (!protectionEndDate) return null;
    if (isRefunded) return "Refunded";
    if (isCompleted) return "Protection concluded";
    if (isDisputed) return "Paused (Disputed)";

    const diffMs = protectionEndDate.getTime() - currentTime;
    if (diffMs <= 0) return "Protection concluding";

    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    if (days > 0) {
      return `${days} day${days > 1 ? "s" : ""} ${hours} hr${hours > 1 ? "s" : ""}`;
    }
    if (hours > 0) {
      return `${hours} hour${hours > 1 ? "s" : ""} ${minutes} min${minutes > 1 ? "s" : ""}`;
    }
    return `${Math.max(1, minutes)} min${minutes > 1 ? "s" : ""}`;
  }, [protectionEndDate, isCompleted, isDisputed, isRefunded, currentTime]);

  // =========================================================================
  // CANONICAL ORDER LIFECYCLE PROGRESS (1 to 8)
  // =========================================================================
  const activeTimelineStage = useMemo(() => {
    if (isRefunded) return 8;
    if (isCancelled) return 8;
    if (isCompleted) return 8;
    if (isDisputed) return 7;
    if (orderStatus === "DELIVERED") return 7;
    if (orderStatus === "SHIPPED") return 5;
    if (hasShippingAddress && orderStatus === "CONFIRMED") return 4;
    if (!hasShippingAddress && orderStatus === "CONFIRMED") return 3;
    return 2;
  }, [isRefunded, isCancelled, isCompleted, isDisputed, orderStatus, hasShippingAddress]);

  const timelineStages = useMemo(() => [
    {
      id: 1,
      title: "Auction Won",
      sub: order?.created_at ? formatDate(order.created_at) : "Confirmed",
      isDone: true,
    },
    {
      id: 2,
      title: "Payment Protected",
      sub: isRefunded ? "Refunded" : (escrowStatus === "HELD" || escrowStatus === "PROTECTED" || winningAmount != null ? "In Escrow" : "Pending"),
      isDone: activeTimelineStage >= 2,
    },
    {
      id: 3,
      title: "Address Confirmed",
      sub: hasShippingAddress ? "Confirmed" : (isBuyer ? "Action Req." : "Awaiting"),
      isDone: activeTimelineStage >= 4 || hasShippingAddress,
    },
    {
      id: 4,
      title: "Seller Shipped",
      sub: order?.shipped_at ? formatDate(order.shipped_at) : (isShippedOrBeyond ? "Dispatched" : hasShippingAddress ? "Preparing" : "Pending"),
      isDone: activeTimelineStage >= 5 || isShippedOrBeyond,
    },
    {
      id: 5,
      title: "In Transit",
      sub: orderStatus === "SHIPPED" ? "On the Way" : (isDeliveredOrBeyond ? "Arrived" : "Pending"),
      isDone: activeTimelineStage >= 6 || isDeliveredOrBeyond,
    },
    {
      id: 6,
      title: "Delivered",
      sub: order?.delivered_at ? formatDate(order.delivered_at) : (isDeliveredOrBeyond ? "Delivered" : "Pending"),
      isDone: activeTimelineStage >= 7 || isDeliveredOrBeyond,
    },
    {
      id: 7,
      title: isRefunded ? "Refunded" : "Buyer Protection",
      sub: isRefunded ? "Refund Issued" : isCompleted ? "Concluded" : isDisputed ? "Disputed" : (orderStatus === "DELIVERED" ? "Active" : "Pending"),
      isDone: isCompleted || isRefunded,
    },
    {
      id: 8,
      title: isRefunded ? "Refunded" : isCancelled ? "Cancelled" : "Completed",
      sub: isRefunded ? "Refund Processed" : isCancelled ? "Order Voided" : isCompleted ? "Settled" : "Pending",
      isDone: isCompleted || isRefunded || isCancelled,
    },
  ], [order, escrowStatus, winningAmount, activeTimelineStage, hasShippingAddress, isBuyer, isShippedOrBeyond, orderStatus, isDeliveredOrBeyond, isCompleted, isDisputed, isRefunded, isCancelled]);

  const timelinePercent = Math.min(100, Math.max(0, ((activeTimelineStage - 1) / 7) * 100));

  // =========================================================================
  // LOADING STATE
  // =========================================================================
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FF] py-10 px-4 sm:px-6 font-body">
        <div className="mx-auto max-w-[1280px] space-y-6 animate-pulse">
          {/* Top Bar Skeleton */}
          <div className="h-5 w-32 bg-[#E2E8F0] rounded"></div>
          {/* Header Skeleton */}
          <div className="rounded-2xl border border-[#E2E2E5] bg-white p-6 sm:p-8 flex flex-col md:flex-row justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="h-20 w-20 rounded-xl bg-[#EEF2F6]"></div>
              <div className="space-y-2">
                <div className="h-4 w-28 bg-[#E2E8F0] rounded-full"></div>
                <div className="h-7 w-64 bg-[#E2E8F0] rounded"></div>
                <div className="h-4 w-40 bg-[#EEF2F6] rounded"></div>
              </div>
            </div>
            <div className="h-16 w-36 bg-[#EEF2F6] rounded-xl self-start md:self-center"></div>
          </div>
          {/* Timeline Skeleton */}
          <div className="rounded-2xl border border-[#E2E2E5] bg-white p-6 h-28"></div>
          {/* Grid Skeleton */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
              <div className="h-52 rounded-2xl bg-white border border-[#E2E2E5]"></div>
              <div className="h-48 rounded-2xl bg-white border border-[#E2E2E5]"></div>
            </div>
            <div className="lg:col-span-4 space-y-6">
              <div className="h-64 rounded-2xl bg-white border border-[#E2E2E5]"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ERROR STATE
  // =========================================================================
  if (error || !order) {
    return (
      <div className="min-h-screen bg-[#F8F9FF] py-16 px-4 sm:px-6 font-body">
        <div className="mx-auto max-w-lg">
          <div className="rounded-2xl border border-[#BEC9C5] bg-white p-8 text-center shadow-sm space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-[#BA1A1A]">
              <AlertTriangleIcon width={28} height={28} />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-heading text-xl font-bold text-[#0B1C30]">
                Order Unavailable
              </h1>
              <p className="text-xs text-[#5D5E61] max-w-sm mx-auto leading-relaxed">
                {error || "You don't have access to this order or it could not be found."}
              </p>
            </div>
            <div className="pt-2">
              <Link
                to="/orders"
                className="inline-flex items-center gap-2 rounded-xl bg-[#00453D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#005F54] transition-colors shadow-xs"
              >
                <ArrowLeftIcon width={14} height={14} />
                <span>Back to Orders</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Status Badge Styling Helper
  const getStatusBadge = () => {
    if (isRefunded) {
      return {
        bg: "bg-rose-50 border-rose-200 text-[#BA1A1A]",
        dot: "bg-[#BA1A1A]",
        label: "REFUNDED",
      };
    }
    if (isCancelled) {
      return {
        bg: "bg-rose-50 border-rose-200 text-[#BA1A1A]",
        dot: "bg-[#BA1A1A]",
        label: "CANCELLED",
      };
    }
    if (orderStatus === "COMPLETED") {
      return {
        bg: "bg-[#EBF7F5] border-[#C6E4DF] text-[#00453D]",
        dot: "bg-[#00453D]",
        label: "COMPLETED",
      };
    }
    if (isDisputed) {
      return {
        bg: "bg-rose-50 border-rose-200 text-[#BA1A1A]",
        dot: "bg-[#BA1A1A]",
        label: "DISPUTED",
      };
    }
    if (orderStatus === "DELIVERED") {
      return {
        bg: "bg-[#EBF7F5] border-[#8CD6C8] text-[#00453D]",
        dot: "bg-[#00453D] animate-pulse",
        label: "DELIVERED · IN INSPECTION",
      };
    }
    if (orderStatus === "SHIPPED") {
      return {
        bg: "bg-[#EBF7F5] border-[#C6E4DF] text-[#00453D]",
        dot: "bg-[#00453D]",
        label: "SHIPPED · IN TRANSIT",
      };
    }
    if (orderStatus === "CONFIRMED") {
      return {
        bg: hasShippingAddress ? "bg-[#F0F5FA] border-[#E2E8F0] text-[#005F54]" : "bg-[#FFF8E6] border-[#FFE2A4] text-[#B45309]",
        dot: hasShippingAddress ? "bg-[#005F54]" : "bg-[#B45309]",
        label: hasShippingAddress ? "CONFIRMED · READY TO SHIP" : "CONFIRMED · AWAITING ADDRESS",
      };
    }
    return {
      bg: "bg-[#F1F5F9] border-[#E2E8F0] text-[#64748B]",
      dot: "bg-[#64748B]",
      label: orderStatus,
    };
  };

  const statusBadge = getStatusBadge();

  return (
    <div className="min-h-screen bg-[#F8F9FF] font-body text-[#3F4946] pb-16">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 py-6 space-y-6">

        {/* TOP BAR / BACK NAVIGATION & ESCROW GUARANTEE */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 font-body text-xs font-semibold text-[#5D5E61] hover:text-[#00453D] transition-colors"
          >
            <ArrowLeftIcon width={14} height={14} />
            <span>Back to Orders</span>
          </Link>

          <div className="flex items-center gap-1.5 text-xs font-body text-[#5D5E61] bg-white border border-[#E2E2E5] px-3 py-1.5 rounded-full shadow-2xs">
            <ShieldCheckIcon width={15} height={15} className="text-[#00453D]" />
            <span className="font-semibold text-[#0B1C30]">Protected by PriceFlow Escrow</span>
          </div>
        </div>

        {/* ACTION NOTIFICATION BANNER */}
        {actionMessage && (
          <div
            className={`rounded-xl border px-4 py-3 font-body text-xs font-semibold flex items-center justify-between transition-all ${
              actionMessage.type === "success"
                ? "border-[#8CD6C8] bg-[#EBF7F5] text-[#00453D]"
                : "border-[#BEC9C5] bg-rose-50 text-[#BA1A1A]"
            }`}
          >
            <div className="flex items-center gap-2">
              <span>{actionMessage.type === "success" ? "✓" : "⚠"}</span>
              <span>{actionMessage.text}</span>
            </div>
            <button
              onClick={() => setActionMessage(null)}
              className="text-current opacity-70 hover:opacity-100 font-bold ml-4"
              aria-label="Close notification"
            >
              ✕
            </button>
          </div>
        )}

        {/* ========================================================================= */}
        {/* ORDER SUMMARY HEADER */}
        {/* ========================================================================= */}
        <div className="rounded-2xl border border-[#E2E2E5] bg-white p-6 sm:p-7 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
          {/* Left: Product Media & Meta */}
          <div className="flex items-start sm:items-center gap-4 sm:gap-5">
            {/* Product Thumbnail */}
            <div className="w-18 h-18 sm:w-22 sm:h-22 shrink-0 rounded-xl border border-[#E2E2E5] bg-[#F8F9FF] flex items-center justify-center overflow-hidden p-1.5 relative shadow-2xs">
              {itemImage ? (
                <img
                  src={itemImage}
                  alt={itemTitle}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-[#5D5E61]">
                  <PackageIcon width={28} height={28} />
                  <span className="text-[9px] font-mono mt-0.5 text-[#6F7976]">No Image</span>
                </div>
              )}
              {auction?.condition && (
                <span className="absolute bottom-1 right-1 bg-[#00453D] text-white text-[8px] font-mono font-bold px-1 rounded uppercase">
                  {auction.condition}
                </span>
              )}
            </div>

            {/* Title, Status, and Order Reference */}
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${statusBadge.bg}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${statusBadge.dot}`}></span>
                  {statusBadge.label}
                </span>

                {order?.auction_id && (
                  <Link
                    to={`/auctions/${order.auction_id}`}
                    className="inline-flex items-center gap-1 font-body text-xs text-[#00453D] hover:underline"
                  >
                    <span>Auction Purchase</span>
                    <ExternalLinkIcon width={11} height={11} />
                  </Link>
                )}
              </div>

              <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#0B1C30] truncate">
                {itemTitle}
              </h1>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5D5E61] font-body">
                <div className="flex items-center gap-1 font-mono text-[11px]">
                  <span>ORDER #{order.order_id ? order.order_id.slice(0, 13) : orderId.slice(0, 13)}…</span>
                  <button
                    type="button"
                    onClick={() => handleCopyOrderId(order.order_id || orderId)}
                    className="text-[#00453D] hover:text-[#005F54] ml-0.5"
                    title="Copy Order ID"
                  >
                    <CopyIcon width={12} height={12} />
                  </button>
                  {copiedOrderId && <span className="text-[10px] text-[#00453D] font-bold">Copied!</span>}
                </div>

                <span className="text-[#BEC9C5]">•</span>

                <span>Placed on {order.created_at ? formatDate(order.created_at) : "Recent"}</span>
              </div>
            </div>
          </div>

          {/* Right: Winning Bid Amount & Guarantee Badge */}
          <div className="text-left md:text-right border-t md:border-t-0 pt-4 md:pt-0 border-[#E2E2E5] space-y-1 shrink-0">
            <span className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
              {isSeller ? "WINNING SALE AMOUNT" : "WINNING BID AMOUNT"}
            </span>
            <div className="font-mono text-2xl sm:text-3xl font-extrabold text-[#00453D]">
              {winningAmount != null ? formatCurrency(winningAmount) : "—"}
            </div>
            <div className="flex items-center md:justify-end gap-1.5 text-xs font-body text-[#5D5E61]">
              <LockIcon width={12} height={12} className="text-[#00453D]" />
              <span className="font-semibold text-[#0B1C30]">100% Escrow Protected</span>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* UNIFIED ORDER PROGRESS TIMELINE */}
        {/* ========================================================================= */}
        <div className="rounded-2xl border border-[#E2E2E5] bg-white p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E2E2E5] pb-4">
            <div className="flex items-center gap-2">
              <h2 className="font-heading text-base font-bold text-[#0B1C30]">
                Order Progress Timeline
              </h2>
            </div>
            <span className="inline-flex items-center rounded-full bg-[#F0F5FA] border border-[#E2E8F0] px-3 py-1 font-mono text-[11px] font-bold text-[#005F54] uppercase tracking-wider self-start sm:self-auto">
              STAGE {activeTimelineStage} OF 8 · {timelineStages[activeTimelineStage - 1]?.title?.toUpperCase()}
            </span>
          </div>

          {/* Horizontal Stepper */}
          <div className="overflow-x-auto no-scrollbar py-2">
            <div className="min-w-[700px] flex items-start justify-between relative px-4">
              {/* Background Stepper Track */}
              <div className="absolute top-4 left-8 right-8 h-0.5 bg-[#E2E8F0] -z-0"></div>
              {/* Completed Stepper Track */}
              <div
                className="absolute top-4 left-8 h-0.5 bg-[#00453D] transition-all duration-500 -z-0"
                style={{ width: `${timelinePercent}%` }}
              ></div>

              {/* 8 Canonical Stage Nodes */}
              {timelineStages.map((stg) => {
                const isCompletedNode = stg.id < activeTimelineStage || (activeTimelineStage === 8 && stg.id === 8);
                const isCurrentNode = stg.id === activeTimelineStage && activeTimelineStage !== 8;

                return (
                  <div key={stg.id} className="flex flex-col items-center text-center space-y-2 relative z-10 w-20">
                    {isCompletedNode ? (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#00453D] text-white text-xs font-bold shadow-xs">
                        ✓
                      </div>
                    ) : isCurrentNode ? (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#00453D] bg-white ring-4 ring-[#EBF7F5] shadow-xs">
                        <div className="h-2.5 w-2.5 rounded-full bg-[#00453D] animate-pulse"></div>
                      </div>
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F1F5F9] text-[#788696] font-mono text-xs font-medium">
                        {stg.id}
                      </div>
                    )}

                    <div className="space-y-0.5">
                      <span
                        className={`block font-body text-[11px] leading-tight ${
                          isCompletedNode || isCurrentNode ? "text-[#0B1C30] font-bold" : "text-[#788696]"
                        }`}
                      >
                        {stg.title}
                      </span>
                      <span className="block font-mono text-[9px] text-[#6F7976]">
                        {stg.sub}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MAIN TWO-COLUMN CONTENT GRID */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* LEFT COLUMN (8 Columns on desktop) */}
          <div className="lg:col-span-8 space-y-6">

            {/* --------------------------------------------------------------------- */}
            {/* 1. ROLE-SPECIFIC CURRENT / NEXT ACTION CARD */}
            {/* --------------------------------------------------------------------- */}
            <div className="rounded-2xl border border-[#E2E2E5] bg-white p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF7F5] text-[#00453D]">
                    <ClockIcon width={20} height={20} />
                  </div>
                  <div>
                    <h2 className="font-heading text-base font-bold text-[#0B1C30]">
                      Current Action
                    </h2>
                    <p className="font-body text-xs text-[#5D5E61]">
                      {isBuyer
                        ? "Next step required for your purchase"
                        : isSeller
                        ? "Next step required to fulfill this sale"
                        : "Order lifecycle step"}
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center rounded-full bg-[#F0F5FA] border border-[#E2E8F0] px-3 py-1 font-mono text-[10px] font-bold text-[#005F54] uppercase tracking-wider">
                  {isRefunded
                    ? "REFUNDED"
                    : isCancelled
                    ? "CANCELLED"
                    : orderStatus === "COMPLETED"
                    ? "COMPLETED"
                    : isDisputed
                    ? "DISPUTE PENDING"
                    : orderStatus === "DELIVERED"
                    ? "INSPECTION WINDOW"
                    : orderStatus === "SHIPPED"
                    ? "IN TRANSIT"
                    : !hasShippingAddress
                    ? "ADDRESS REQUIRED"
                    : "READY TO SHIP"}
                </span>
              </div>

              {/* BUYER ACTIONS */}
              {isBuyer && (
                <div className="space-y-4">
                  {/* Step A: Address Missing */}
                  {orderStatus === "CONFIRMED" && !hasShippingAddress && !isRefunded && !isCancelled && (
                    <div className="space-y-4">
                      <div className="rounded-xl bg-[#FFF8E6] border border-[#FFE2A4] p-4 text-xs font-body text-[#B45309] space-y-1">
                        <p className="font-bold text-sm">Please confirm your delivery address</p>
                        <p className="text-[#854D0E]">
                          The seller cannot dispatch your item until you provide a verified shipping destination.
                        </p>
                      </div>

                      {addressError && (
                        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-[#BA1A1A] font-body">
                          {addressError}
                        </div>
                      )}

                      <form onSubmit={handleConfirmAddress} className="space-y-4 font-body text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="block font-semibold text-[#0B1C30]">Recipient Full Name *</label>
                            <input
                              type="text"
                              value={buyerFullName}
                              onChange={(e) => setBuyerFullName(e.target.value)}
                              placeholder="e.g. John Doe"
                              className="w-full rounded-xl border border-[#E2E2E5] bg-[#F8F9FF] p-3 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D] focus:bg-white"
                              required
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block font-semibold text-[#0B1C30]">Contact Phone Number *</label>
                            <input
                              type="text"
                              value={buyerPhone}
                              onChange={(e) => setBuyerPhone(e.target.value)}
                              placeholder="+91 XXXXXXXXXX"
                              className="w-full rounded-xl border border-[#E2E2E5] bg-[#F8F9FF] p-3 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D] focus:bg-white"
                              required
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="block font-semibold text-[#0B1C30]">Street Address (House/Flat No, Landmark) *</label>
                          <textarea
                            rows={2}
                            value={buyerAddress}
                            onChange={(e) => setBuyerAddress(e.target.value)}
                            placeholder="Flat/House No, Building, Street, Area, Landmark"
                            className="w-full rounded-xl border border-[#E2E2E5] bg-[#F8F9FF] p-3 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D] focus:bg-white"
                            required
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <div className="space-y-1">
                            <label className="block font-semibold text-[#0B1C30]">City *</label>
                            <input
                              type="text"
                              value={buyerCity}
                              onChange={(e) => setBuyerCity(e.target.value)}
                              placeholder="City"
                              className="w-full rounded-xl border border-[#E2E2E5] bg-[#F8F9FF] p-3 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D] focus:bg-white"
                              required
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block font-semibold text-[#0B1C30]">State *</label>
                            <input
                              type="text"
                              value={buyerState}
                              onChange={(e) => setBuyerState(e.target.value)}
                              placeholder="State"
                              className="w-full rounded-xl border border-[#E2E2E5] bg-[#F8F9FF] p-3 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D] focus:bg-white"
                              required
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block font-semibold text-[#0B1C30]">PIN / Postal Code *</label>
                            <input
                              type="text"
                              value={buyerPostalCode}
                              onChange={(e) => setBuyerPostalCode(e.target.value)}
                              placeholder="PIN Code"
                              className="w-full rounded-xl border border-[#E2E2E5] bg-[#F8F9FF] p-3 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D] focus:bg-white"
                              required
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block font-semibold text-[#0B1C30]">Country *</label>
                            <input
                              type="text"
                              value={buyerCountry}
                              onChange={(e) => setBuyerCountry(e.target.value)}
                              placeholder="Country"
                              className="w-full rounded-xl border border-[#E2E2E5] bg-[#F8F9FF] p-3 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D] focus:bg-white"
                              required
                            />
                          </div>
                        </div>

                        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E2E2E5]">
                          <p className="text-[11px] text-[#5D5E61]">
                            Your address will be shared securely with the seller to dispatch the parcel.
                          </p>
                          <button
                            type="submit"
                            disabled={addressSubmitting}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00453D] px-6 py-3 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs disabled:opacity-50"
                          >
                            {addressSubmitting ? "Confirming..." : "Confirm Delivery Address"}
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {/* Step B: Address Confirmed, Awaiting Seller Dispatch */}
                  {orderStatus === "CONFIRMED" && hasShippingAddress && !isRefunded && !isCancelled && (
                    <div className="rounded-xl bg-[#EBF7F5] border border-[#C6E4DF] p-4 text-xs font-body text-[#00453D] flex items-start gap-3">
                      <CheckCircleIcon width={20} height={20} className="shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="font-bold text-sm">Delivery Address Confirmed</p>
                        <p className="text-[#3F4946]">
                          The seller has been notified to prepare and dispatch your parcel. You will receive carrier tracking updates here once shipped.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Step C: In Transit / Shipped */}
                  {orderStatus === "SHIPPED" && !isRefunded && !isCancelled && (
                    <div className="space-y-4">
                      <div className="rounded-xl bg-[#F0F5FA] border border-[#E2E8F0] p-4 text-xs font-body space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#0B1C30] text-sm">Your order is on the way</span>
                          <span className="font-mono font-bold text-[#00453D]">{carrierName}</span>
                        </div>
                        <p className="text-[#5D5E61]">
                          Carrier tracking number: <strong className="font-mono text-[#0B1C30]">{trackingNo}</strong>. When you have physically received and inspected the parcel, click below to mark it as delivered.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleMarkDelivered}
                          disabled={actionLoading}
                          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00453D] px-6 py-3 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs disabled:opacity-50"
                        >
                          <CheckCircleIcon width={16} height={16} />
                          <span>{actionLoading ? "Updating..." : "Mark as Delivered"}</span>
                        </button>
                        <span className="text-xs text-[#5D5E61]">
                          Activates your {protectionDurationTitle} window.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Step D: Delivered / Protection Active */}
                  {orderStatus === "DELIVERED" && !isRefunded && !isCancelled && !isDisputed && (
                    <div className="space-y-4">
                      <div className="rounded-xl bg-[#EBF7F5] border border-[#8CD6C8] p-4 text-xs font-body space-y-2 text-[#00453D]">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm">Your order has been delivered</span>
                          <span className="font-mono font-bold">{protectionDurationLabel} ACTIVE</span>
                        </div>
                        <p className="text-[#3F4946]">
                          Please inspect your delivered item. If satisfied, confirm receipt to release funds to the seller. If you received a defective, damaged, or mismatched item, report a problem immediately before the window ends.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={handleConfirmReceipt}
                          disabled={actionLoading}
                          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00453D] px-6 py-3 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs disabled:opacity-50"
                        >
                          <CheckCircleIcon width={16} height={16} />
                          <span>{actionLoading ? "Releasing..." : "Confirm Receipt & Release Funds"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowDisputeModal(true)}
                          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#BA1A1A] bg-white px-5 py-3 text-xs font-bold text-[#BA1A1A] hover:bg-rose-50 transition-colors"
                        >
                          <AlertTriangleIcon width={15} height={15} />
                          <span>Report a Problem</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Step E: Completed */}
                  {orderStatus === "COMPLETED" && !isRefunded && !isCancelled && (
                    <div className="rounded-xl bg-[#EBF7F5] border border-[#C6E4DF] p-4 text-xs font-body text-[#00453D] flex items-center gap-3">
                      <CheckCircleIcon width={20} height={20} className="shrink-0" />
                      <div>
                        <p className="font-bold text-sm">Order Completed</p>
                        <p className="text-[#3F4946]">
                          Thank you for using PriceFlow! The transaction has been finalized and escrow payment disbursed to the seller.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Step F: Disputed */}
                  {isDisputed && !isRefunded && !isCancelled && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs font-body text-[#BA1A1A] space-y-1.5">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <AlertTriangleIcon width={16} height={16} />
                        <span>Escrow Dispute Active</span>
                      </div>
                      <p className="text-[#3F4946]">
                        You reported an issue for this order. Escrow settlement is currently paused while our resolution team reviews details with the seller.
                      </p>
                    </div>
                  )}

                  {/* Step G: Refunded */}
                  {isRefunded && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-5 font-body text-xs text-[#BA1A1A] space-y-2">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <AlertTriangleIcon width={18} height={18} />
                        <span>Order Refunded</span>
                      </div>
                      <p className="text-[#3F4946] leading-relaxed">
                        This order has been refunded. The escrow payment of{" "}
                        <strong className="font-mono text-[#0B1C30]">{winningAmount != null ? formatCurrency(winningAmount) : "funds"}</strong> has been returned to your account.
                      </p>
                    </div>
                  )}

                  {/* Step H: Cancelled */}
                  {isCancelled && !isRefunded && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs font-body text-[#BA1A1A] space-y-1.5">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <AlertTriangleIcon width={16} height={16} />
                        <span>Order Cancelled</span>
                      </div>
                      <p className="text-[#3F4946] leading-relaxed">
                        This order was cancelled and is no longer active.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* SELLER ACTIONS */}
              {isSeller && (
                <div className="space-y-4">
                  {/* Step A: Awaiting Buyer Address */}
                  {orderStatus === "CONFIRMED" && !hasShippingAddress && !isRefunded && !isCancelled && (
                    <div className="rounded-xl bg-[#FFF8E6] border border-[#FFE2A4] p-4 text-xs font-body text-[#B45309] space-y-1">
                      <p className="font-bold text-sm">Waiting for Buyer Address</p>
                      <p className="text-[#854D0E]">
                        The buyer has not yet confirmed their delivery address. Shipping entry will unlock automatically as soon as the address is provided.
                      </p>
                    </div>
                  )}

                  {/* Step B: Address Confirmed -> Ready to Ship */}
                  {orderStatus === "CONFIRMED" && hasShippingAddress && !isRefunded && !isCancelled && (
                    <div className="space-y-4">
                      <div className="rounded-xl bg-[#F0F5FA] border border-[#E2E8F0] p-4 text-xs font-body space-y-1">
                        <p className="font-bold text-[#0B1C30] text-sm">Ready to Ship</p>
                        <p className="text-[#5D5E61]">
                          Pack the item securely and dispatch to the verified address below. Enter the shipping carrier and tracking number to update the buyer.
                        </p>
                      </div>

                      <form onSubmit={handleMarkShipped} className="space-y-4 font-body text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                              SHIPPING CARRIER *
                            </label>
                            <input
                              type="text"
                              value={shipCarrier}
                              onChange={(e) => setShipCarrier(e.target.value)}
                              placeholder="e.g. DHL Express, Blue Dart, FedEx, Delhivery"
                              className="w-full rounded-xl border border-[#E2E2E5] bg-[#F8F9FF] p-3 text-xs font-semibold text-[#0B1C30] focus:outline-none focus:border-[#00453D] focus:bg-white"
                              required
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                              TRACKING NUMBER / WAYBILL *
                            </label>
                            <input
                              type="text"
                              value={shipTrackingNo}
                              onChange={(e) => setShipTrackingNo(e.target.value)}
                              placeholder="Enter waybill or tracking ID"
                              className="w-full rounded-xl border border-[#E2E2E5] bg-[#F8F9FF] p-3 font-mono font-bold text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D] focus:bg-white"
                              required
                            />
                          </div>
                        </div>

                        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E2E2E5]">
                          <p className="text-[11px] text-[#5D5E61]">
                            Tracking telemetry will be shared with the buyer instantly.
                          </p>
                          <button
                            type="submit"
                            disabled={actionLoading || !shipCarrier.trim() || !shipTrackingNo.trim()}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00453D] px-6 py-3 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs disabled:opacity-50"
                          >
                            <PackageIcon width={16} height={16} />
                            <span>{actionLoading ? "Updating..." : "Mark as Shipped"}</span>
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {/* Step C: Shipped / In Transit */}
                  {orderStatus === "SHIPPED" && !isRefunded && !isCancelled && (
                    <div className="rounded-xl bg-[#F0F5FA] border border-[#E2E8F0] p-4 text-xs font-body space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#0B1C30] text-sm">Shipment in Transit</span>
                        <span className="font-mono text-[#00453D] font-bold">{carrierName}</span>
                      </div>
                      <p className="text-[#5D5E61]">
                        Tracking number: <strong className="font-mono text-[#0B1C30]">{trackingNo}</strong>. The buyer has been provided with tracking details. Escrow funds will remain safely held until delivery and inspection.
                      </p>
                    </div>
                  )}

                  {/* Step D: Delivered / Protection Period Running */}
                  {orderStatus === "DELIVERED" && !isRefunded && !isCancelled && !isDisputed && (
                    <div className="rounded-xl bg-[#EBF7F5] border border-[#8CD6C8] p-4 text-xs font-body space-y-2 text-[#00453D]">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm">Delivered · Buyer Protection Active</span>
                        <span className="font-mono font-bold">{protectionDurationLabel}</span>
                      </div>
                      <p className="text-[#3F4946]">
                        The item has reached the buyer. Your payout of <strong className="text-[#00453D]">{sellerPayout != null ? formatCurrency(sellerPayout) : "—"}</strong> will disburse automatically to your wallet account upon buyer confirmation or when the inspection window concludes.
                      </p>
                    </div>
                  )}

                  {/* Step E: Completed */}
                  {orderStatus === "COMPLETED" && !isRefunded && !isCancelled && (
                    <div className="rounded-xl bg-[#EBF7F5] border border-[#C6E4DF] p-4 text-xs font-body text-[#00453D] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm">Order Completed & Payout Settled</span>
                        <span className="font-mono text-base font-extrabold text-[#00453D]">
                          {sellerPayout != null ? formatCurrency(sellerPayout) : "—"}
                        </span>
                      </div>
                      <p className="text-[#3F4946]">
                        Transaction successfully finalized. Escrow funds have been disbursed to your seller account.
                      </p>
                    </div>
                  )}

                  {/* Step F: Disputed */}
                  {isDisputed && !isRefunded && !isCancelled && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs font-body text-[#BA1A1A] space-y-1.5">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <AlertTriangleIcon width={16} height={16} />
                        <span>Buyer Reported a Problem</span>
                      </div>
                      <p className="text-[#3F4946]">
                        An escrow dispute was initiated by the buyer. Payout disbursal is currently frozen while support investigates the claim.
                      </p>
                    </div>
                  )}

                  {/* Step G: Refunded */}
                  {isRefunded && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-5 font-body text-xs text-[#BA1A1A] space-y-2">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <AlertTriangleIcon width={18} height={18} />
                        <span>Order Refunded</span>
                      </div>
                      <p className="text-[#3F4946] leading-relaxed">
                        This order dispute was resolved as refunded. Escrow funds were returned to the buyer.
                      </p>
                    </div>
                  )}

                  {/* Step H: Cancelled */}
                  {isCancelled && !isRefunded && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs font-body text-[#BA1A1A] space-y-1.5">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <AlertTriangleIcon width={16} height={16} />
                        <span>Order Cancelled</span>
                      </div>
                      <p className="text-[#3F4946] leading-relaxed">
                        This order was cancelled.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* VIEWER / ADMIN INFORMATIONAL ACTION */}
              {!isBuyer && !isSeller && (
                <div className="rounded-xl bg-[#F0F5FA] border border-[#E2E8F0] p-4 text-xs font-body text-[#3F4946] space-y-1">
                  <p className="font-bold text-[#0B1C30]">
                    Status: {statusBadge.label}
                  </p>
                  <p className="text-[#5D5E61]">
                    {isRefunded
                      ? "Order dispute resolved and refunded to the buyer."
                      : isCancelled
                      ? "Order has been cancelled."
                      : orderStatus === "COMPLETED"
                      ? "Order lifecycle finished and payment disbursed."
                      : orderStatus === "DELIVERED"
                      ? "Order is delivered and in active inspection window."
                      : orderStatus === "SHIPPED"
                      ? "Order is dispatched and in transit."
                      : hasShippingAddress
                      ? "Awaiting seller to dispatch shipment."
                      : "Awaiting buyer to confirm delivery address."}
                  </p>
                </div>
              )}
            </div>

            {/* --------------------------------------------------------------------- */}
            {/* 2. BUYER PROTECTION CARD (ESCROW PROTECTION WINDOW) */}
            {/* --------------------------------------------------------------------- */}
            <div className="rounded-2xl border border-[#E2E2E5] bg-white p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF7F5] text-[#00453D]">
                    <ShieldCheckIcon width={20} height={20} />
                  </div>
                  <div>
                    <h2 className="font-heading text-base font-bold text-[#0B1C30]">
                      Buyer Protection
                    </h2>
                    <span className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                      {protectionDurationTitle.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${
                    isRefunded
                      ? "bg-rose-50 text-[#BA1A1A] border border-rose-200"
                      : isCompleted
                      ? "bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]"
                      : isDisputed
                      ? "bg-rose-50 text-[#BA1A1A] border border-rose-200"
                      : orderStatus === "DELIVERED"
                      ? "bg-[#EBF7F5] text-[#00453D] border border-[#8CD6C8]"
                      : "bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]"
                  }`}>
                    {isRefunded
                      ? "REFUNDED"
                      : isCompleted
                      ? "✓ PROTECTION COMPLETED"
                      : isDisputed
                      ? "⚠ DISPUTED"
                      : orderStatus === "DELIVERED"
                      ? "● PROTECTION ACTIVE"
                      : "NOT STARTED"}
                  </span>
                </div>
              </div>

              {/* Protection Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-xl bg-[#F0F5FA] p-4 border border-[#E2E8F0] font-body text-xs">
                <div className="space-y-0.5">
                  <span className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase">
                    PROTECTION PERIOD
                  </span>
                  <span className="font-bold text-[#0B1C30] font-mono text-sm">
                    {protectionDurationLabel}
                  </span>
                </div>

                <div className="space-y-0.5">
                  <span className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase">
                    STARTED
                  </span>
                  <span className="font-medium text-[#0B1C30]">
                    {protectionStartedDate ? formatDate(protectionStartedDate) : "After Delivery"}
                  </span>
                </div>

                <div className="space-y-0.5">
                  <span className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase">
                    ENDS
                  </span>
                  <span className="font-medium text-[#0B1C30]">
                    {protectionEndDate ? formatDate(protectionEndDate) : "Upon Delivery"}
                  </span>
                </div>

                <div className="space-y-0.5">
                  <span className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase">
                    TIME REMAINING
                  </span>
                  <span className={`font-bold font-mono text-xs ${
                    isRefunded ? "text-[#BA1A1A]" : orderStatus === "DELIVERED" && !isCompleted ? "text-[#00453D]" : "text-[#5D5E61]"
                  }`}>
                    {protectionRemainingText || (orderStatus === "DELIVERED" ? "Active" : "Not Started")}
                  </span>
                </div>
              </div>

              {/* Explanatory Lifecycle Callout */}
              <div className="space-y-2">
                <div className="flex items-start gap-2.5 text-xs font-body text-[#5D5E61] leading-relaxed">
                  <InfoIcon width={16} height={16} className="text-[#00453D] shrink-0 mt-0.5" />
                  <div>
                    {isRefunded ? (
                      <p>
                        This transaction was resolved with a refund. The funds have been returned to the buyer's account.
                      </p>
                    ) : orderStatus === "COMPLETED" ? (
                      <p>
                        The inspection window concluded successfully. Payment was safely released from PriceFlow Escrow to the seller.
                      </p>
                    ) : orderStatus === "DELIVERED" ? (
                      <p>
                        Your payment of <strong className="text-[#0B1C30]">{winningAmount != null ? formatCurrency(winningAmount) : "—"}</strong> is fully protected in PriceFlow Escrow while you inspect the delivered item. Payout will disburse when you confirm receipt or after the window ends without dispute.
                      </p>
                    ) : (
                      <p>
                        Protection starts after delivery. Your payment remains securely locked in PriceFlow Escrow throughout shipping and will not disburse until you have received and inspected the item.
                      </p>
                    )}
                  </div>
                </div>

                {/* Visual Progress Bar */}
                <div className="w-full h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${isRefunded ? "bg-[#BA1A1A]" : "bg-[#00453D]"}`}
                    style={{
                      width: isRefunded || isCompleted ? "100%" : orderStatus === "DELIVERED" ? "75%" : isShippedOrBeyond ? "45%" : "20%",
                    }}
                  ></div>
                </div>
              </div>
            </div>

            {/* --------------------------------------------------------------------- */}
            {/* 3. DELIVERY & SHIPMENT INFORMATION CARD */}
            {/* --------------------------------------------------------------------- */}
            <div className="rounded-2xl border border-[#E2E2E5] bg-white p-6 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E2E5] pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF7F5] text-[#00453D]">
                    <MapPinIcon width={20} height={20} />
                  </div>
                  <div>
                    <h2 className="font-heading text-base font-bold text-[#0B1C30]">
                      Delivery & Shipment
                    </h2>
                    <span className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                      FULFILLMENT & CARRIER TELEMETRY
                    </span>
                  </div>
                </div>

                {hasShippingAddress && (
                  <button
                    type="button"
                    onClick={() => handleCopyAddress(`${buyerDisplayName}\n${rawAddress}`)}
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#00453D] hover:underline self-start sm:self-auto"
                  >
                    <CopyIcon width={13} height={13} />
                    <span>{copiedAddress ? "COPIED! ✓" : "COPY ADDRESS"}</span>
                  </button>
                )}
              </div>

              {/* Delivery Address Box */}
              <div className="space-y-3">
                <span className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                  DELIVERY DESTINATION
                </span>

                {hasShippingAddress ? (
                  <div className="rounded-xl bg-[#F0F5FA] p-4 border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-body text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-[#0B1C30] text-sm">{buyerDisplayName}</h3>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-2 py-0.2 font-mono text-[9px] font-bold text-[#005F54] uppercase">
                          ✓ VERIFIED ADDRESS
                        </span>
                      </div>
                      {addressLines.map((line, idx) => (
                        <p key={idx} className="text-[#3F4946] leading-tight">{line}</p>
                      ))}
                    </div>

                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white border border-[#E2E8F0] text-xl shrink-0">
                      📦
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#F8F9FF] p-6 border border-dashed border-[#BEC9C5] text-center font-body text-xs text-[#5D5E61] space-y-1">
                    <p className="font-semibold text-[#0B1C30] text-sm">
                      {isBuyer ? "Address not confirmed yet." : "Waiting for buyer to confirm delivery address."}
                    </p>
                    <p className="text-[11px] text-[#6F7976]">
                      {isBuyer
                        ? "Please provide your shipping details in the Current Action section above."
                        : "Shipping label and carrier entry will unlock once the buyer provides their verified address."}
                    </p>
                  </div>
                )}
              </div>

              {/* Carrier & Tracking Telemetry */}
              <div className="space-y-3 pt-2">
                <span className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                  SHIPMENT TELEMETRY
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-[#F0F5FA] p-4 border border-[#E2E8F0] font-body text-xs">
                  <div>
                    <span className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase mb-1">
                      CARRIER
                    </span>
                    <span className="font-bold text-[#0B1C30]">{carrierName}</span>
                  </div>

                  <div>
                    <span className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase mb-1">
                      TRACKING NUMBER
                    </span>
                    <div className="flex items-center gap-1.5 font-mono font-bold text-[#00453D]">
                      <span>{trackingNo}</span>
                      {isShippedOrBeyond && trackingNo !== "Not available" && (
                        <button
                          type="button"
                          onClick={() => handleCopyTracking(trackingNo)}
                          className="hover:text-[#005F54]"
                          title="Copy tracking number"
                        >
                          <CopyIcon width={12} height={12} />
                        </button>
                      )}
                      {copiedTracking && <span className="text-[10px] font-body text-[#00453D]">Copied!</span>}
                    </div>
                  </div>

                  <div>
                    <span className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase mb-1">
                      DELIVERY STATUS
                    </span>
                    <span className="font-bold text-[#005F54]">{deliveredDateDisplay}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* --------------------------------------------------------------------- */}
            {/* 4. HELP & SUPPORT / DISPUTE CARD */}
            {/* --------------------------------------------------------------------- */}
            <div className="rounded-2xl border border-[#E2E2E5] bg-white p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 font-body">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F0F5FA] text-[#00453D] shrink-0">
                  <HelpCircleIcon width={20} height={20} />
                </div>
                <div className="space-y-0.5">
                  <h3 className="font-bold text-[#0B1C30] text-sm">
                    Need assistance with this order?
                  </h3>
                  <p className="text-xs text-[#5D5E61]">
                    If there is an issue with delivery or product condition, our escrow mediation team is available 24/7.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                {isBuyer && !isCompleted && !isRefunded && !isCancelled && !isDisputed && (
                  <button
                    type="button"
                    onClick={() => setShowDisputeModal(true)}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#BA1A1A] bg-white px-4 py-2.5 text-xs font-semibold text-[#BA1A1A] hover:bg-rose-50 transition-colors"
                  >
                    <AlertTriangleIcon width={13} height={13} />
                    <span>Report a Problem</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => alert("Connecting to PriceFlow Marketplace Support line...")}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center rounded-xl bg-[#F1F5F9] px-4 py-2.5 text-xs font-semibold text-[#0B1C30] hover:bg-[#E2E8F0] transition-colors"
                >
                  Contact Support
                </button>
              </div>
            </div>

          </div>

          {/* RIGHT COLUMN (4 Columns on desktop) */}
          <div className="lg:col-span-4 space-y-6">

            {/* --------------------------------------------------------------------- */}
            {/* 1. PAYMENT & ESCROW SUMMARY CARD */}
            {/* --------------------------------------------------------------------- */}
            <div className="rounded-2xl border border-[#E2E2E5] bg-white p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-4">
                <h2 className="font-heading text-base font-bold text-[#0B1C30]">
                  Payment & Escrow
                </h2>
                <span className={`font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                  isRefunded
                    ? "text-[#BA1A1A] bg-rose-50 border border-rose-200"
                    : "text-[#00453D] bg-[#EBF7F5] border border-[#C6E4DF]"
                }`}>
                  ● {isRefunded ? "REFUNDED" : escrowStatus === "SETTLED" ? "SETTLED" : "PROTECTED"}
                </span>
              </div>

              {/* Financial Line Items */}
              <div className="space-y-3 font-body text-xs">
                <div className="flex justify-between text-[#3F4946]">
                  <span>Winning Price</span>
                  <span className="font-mono font-bold text-[#0B1C30]">
                    {winningAmount != null ? formatCurrency(winningAmount) : "—"}
                  </span>
                </div>

                <div className="flex justify-between text-[#5D5E61]">
                  <span>Platform Fee (2%)</span>
                  <span className="font-mono text-[#BA1A1A] font-semibold">
                    {platformFee != null ? `- ${formatCurrency(platformFee)}` : "—"}
                  </span>
                </div>

                <div className="border-t border-[#E2E2E5] pt-3 flex justify-between items-baseline">
                  <span className="font-heading font-bold text-[#0B1C30] text-sm">
                    Seller Payout (98%)
                  </span>
                  <span className={`font-mono text-xl font-extrabold ${isRefunded ? "text-[#BA1A1A]" : "text-[#00453D]"}`}>
                    {isRefunded ? "₹0 (Refunded)" : (sellerPayout != null ? formatCurrency(sellerPayout) : "—")}
                  </span>
                </div>
              </div>

              {/* Settlement Status Card */}
              <div className="rounded-xl bg-[#F0F5FA] p-4 border border-[#E2E8F0] space-y-2.5 font-body text-xs">
                <div className="flex justify-between font-mono text-[10px] font-bold">
                  <span className="text-[#6F7976]">ESCROW STATUS</span>
                  <span className={isRefunded ? "text-[#BA1A1A]" : "text-[#005F54]"}>
                    {isRefunded ? "REFUNDED" : (escrowStatus || "HELD")}
                  </span>
                </div>

                <div className="flex justify-between font-mono text-[10px] font-bold">
                  <span className="text-[#6F7976]">SETTLEMENT</span>
                  <span className={isRefunded ? "text-[#BA1A1A]" : isCompleted ? "text-[#005F54]" : "text-[#B45309]"}>
                    {isRefunded ? "REFUNDED TO BUYER" : isCompleted ? "✓ SETTLED" : "PENDING"}
                  </span>
                </div>

                <p className="text-[11px] text-[#5D5E61] leading-tight pt-1 border-t border-[#E2E8F0]">
                  {isRefunded
                    ? "Escrow funds have been returned to the buyer."
                    : isCompleted
                    ? "Escrow funds have been successfully released and disbursed."
                    : "Funds are securely vaulted in PriceFlow Escrow until delivery and inspection conclude."}
                </p>
              </div>
            </div>

            {/* --------------------------------------------------------------------- */}
            {/* 2. COUNTERPART INFORMATION CARD */}
            {/* --------------------------------------------------------------------- */}
            <div className="rounded-2xl border border-[#E2E2E5] bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-3">
                <span className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                  {isSeller ? "BUYER INFORMATION" : "SELLER INFORMATION"}
                </span>
                <span className="inline-flex items-center rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-2 py-0.5 font-mono text-[9px] font-bold text-[#005F54] uppercase">
                  VERIFIED
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EEF2F6] font-mono text-sm font-bold text-[#0B1C30] shrink-0 border border-[#E2E8F0]">
                  {isSeller ? buyerInitials : sellerInitials}
                </div>
                <div className="space-y-0.5 text-xs font-body min-w-0">
                  <h3 className="font-bold text-[#0B1C30] text-sm truncate">
                    {isSeller ? buyerDisplayName : sellerDisplayName}
                  </h3>
                  <p className="font-mono text-[11px] text-[#6F7976] truncate">
                    {isSeller ? buyerUsername : sellerUsername}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E2E2E5]">
                {order.auction_id && (
                  <Link
                    to={`/auctions/${order.auction_id}`}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F0F5FA] py-2.5 px-4 text-xs font-semibold text-[#00453D] hover:bg-[#E2E8F0] transition-colors"
                  >
                    <span>View Auction Listing</span>
                    <ExternalLinkIcon width={12} height={12} />
                  </Link>
                )}
              </div>
            </div>

            {/* --------------------------------------------------------------------- */}
            {/* 3. ORDER STATUS QUICK SUMMARY */}
            {/* --------------------------------------------------------------------- */}
            <div className="rounded-2xl border border-[#E2E2E5] bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-3">
                <h2 className="font-heading text-sm font-bold text-[#0B1C30]">
                  Order Overview
                </h2>
                <span className="font-mono text-[10px] font-bold text-[#6F7976] uppercase">
                  SUMMARY
                </span>
              </div>

              <div className="space-y-3 font-body text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-[#6F7976]">Auction</span>
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]">
                    WON
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-[#6F7976]">Buyer Address</span>
                  <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    hasShippingAddress
                      ? "bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]"
                      : "bg-[#FFF8E6] text-[#B45309] border border-[#FFE2A4]"
                  }`}>
                    {hasShippingAddress ? "CONFIRMED" : "PENDING"}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-[#6F7976]">Escrow Vault</span>
                  <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isRefunded
                      ? "bg-rose-50 text-[#BA1A1A] border border-rose-200"
                      : "bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]"
                  }`}>
                    {isRefunded ? "REFUNDED" : (escrowStatus || "HELD")}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-[#6F7976]">Dispatch</span>
                  <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isShippedOrBeyond
                      ? "bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]"
                      : "bg-[#F1F5F9] text-[#64748B]"
                  }`}>
                    {isShippedOrBeyond ? "SHIPPED" : "PENDING"}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-[#6F7976]">Settlement</span>
                  <span className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isRefunded
                      ? "bg-rose-50 text-[#BA1A1A] border border-rose-200"
                      : isCompleted
                      ? "bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]"
                      : "bg-[#F1F5F9] text-[#64748B]"
                  }`}>
                    {isRefunded ? "REFUNDED" : isCompleted ? "SETTLED" : "PENDING"}
                  </span>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>

      {/* ========================================================================= */}
      {/* DISPUTE REPORTING MODAL */}
      {/* ========================================================================= */}
      {showDisputeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E2E5] bg-white p-6 shadow-xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-3">
              <div className="flex items-center gap-2 text-[#BA1A1A]">
                <AlertTriangleIcon width={18} height={18} />
                <h3 className="font-heading text-base font-bold text-[#0B1C30]">Report an Order Issue</h3>
              </div>
              <button
                onClick={() => setShowDisputeModal(false)}
                className="text-[#6F7976] hover:text-[#0B1C30] font-bold p-1"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <p className="font-body text-xs text-[#5D5E61] leading-relaxed">
              Opening a dispute pauses seller payout in PriceFlow Escrow while our resolution team reviews the evidence.
            </p>

            {disputeError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 font-body text-xs text-[#BA1A1A]">
                {disputeError}
              </div>
            )}

            <form onSubmit={handleSubmitDispute} className="space-y-4 font-body text-xs">
              <div className="space-y-1">
                <label className="block font-semibold text-[#0B1C30]">Reason for Issue *</label>
                <select
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E2E5] p-3 text-xs bg-[#F8F9FF] text-[#0B1C30] focus:outline-none focus:border-[#00453D] focus:bg-white"
                >
                  <option value="Not as Described">Item Not as Described / Discrepancy</option>
                  <option value="Item Damaged">Item Damaged in Transit</option>
                  <option value="Defective">Defective / Non-Functional Component</option>
                  <option value="Wrong Item">Incorrect Item Received</option>
                  <option value="Other">Other Issue</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block font-semibold text-[#0B1C30]">Detailed Description *</label>
                <textarea
                  rows={4}
                  value={disputeDescription}
                  onChange={(e) => setDisputeDescription(e.target.value)}
                  placeholder="Describe the discrepancy, condition or defects in detail..."
                  className="w-full rounded-xl border border-[#E2E2E5] p-3 text-xs bg-[#F8F9FF] text-[#0B1C30] focus:outline-none focus:border-[#00453D] focus:bg-white"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E2E5]">
                <button
                  type="button"
                  onClick={() => setShowDisputeModal(false)}
                  className="rounded-xl px-4 py-2.5 text-xs font-semibold text-[#5D5E61] hover:bg-[#F8F9FF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={disputeSubmitting}
                  className="rounded-xl bg-[#BA1A1A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-red-700 transition-colors disabled:opacity-50"
                >
                  {disputeSubmitting ? "Submitting..." : "Submit Dispute"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
