import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  ClockIcon,
  SearchIcon,
  ShieldCheckIcon,
  LockIcon,
  UserIcon,
  ExternalLinkIcon,
  TrendingUpIcon,
  PackageIcon,
  AlertTriangleIcon,
} from "../ui/icons";
import { formatCurrency, formatDate, shortId, toDate } from "../../utils/formatters";
import { getAdminAuctions } from "../../api/auctions";
import AdminAuctionDetailDrawer from "./AdminAuctionDetailDrawer";

// Thumbnail component with fallback
function AuctionThumbnail({ src, title }) {
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [src]);

  const showImage = Boolean(src) && !imgErr;

  return (
    <div className="h-8 w-8 shrink-0 overflow-hidden rounded bg-[#E2E8F0] border border-[#E2E2E5] flex items-center justify-center text-[#00453D] text-[10px] font-bold font-mono">
      {showImage ? (
        <img
          src={src}
          alt={title || "Thumbnail"}
          onError={() => setImgErr(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>📦</span>
      )}
    </div>
  );
}

// Client-side CSV Exporter for Auctions
function exportAuctionsToCSV(auctionsList) {
  if (!auctionsList || auctionsList.length === 0) return;
  const headers = [
    "Auction ID",
    "Product Title",
    "Seller ID",
    "Starting Price",
    "Status",
    "Start Time",
    "Close Time",
    "Created Time",
  ];
  const rows = auctionsList.map((a) => [
    `"${(a.id || "").replace(/"/g, '""')}"`,
    `"${(a.title || "").replace(/"/g, '""')}"`,
    `"${(a.seller_id || "").replace(/"/g, '""')}"`,
    a.starting_price || 0,
    a.status || "OPEN",
    `"${formatDate(a.start_at || a.start_time)}"`,
    `"${formatDate(a.closes_at || a.end_time)}"`,
    `"${formatDate(a.created_at)}"`,
  ]);

  const csvContent =
    "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `priceflow_auctions_export_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Centralized status normalization and presentation mapping
export function mapAuctionStatus(auction) {
  if (!auction) return { key: "UNKNOWN", label: "UNKNOWN", isEndingSoon: false };

  const raw = String(auction.status || "").toUpperCase();
  const closesAt = toDate(auction.closes_at || auction.end_time);
  const now = Date.now();

  if (raw === "CANCELLED" || raw === "CANCELED") {
    return { key: "CANCELLED", label: "CANCELLED", isEndingSoon: false };
  }

  if (raw === "SCHEDULED" || raw === "UPCOMING") {
    return { key: "UPCOMING", label: "UPCOMING", isEndingSoon: false };
  }

  if (raw === "CLOSED" || raw === "COMPLETED" || raw === "ENDED" || raw === "MATCHED") {
    return { key: "COMPLETED", label: raw === "MATCHED" ? "MATCHED" : "COMPLETED", isEndingSoon: false };
  }

  if (raw === "OPEN" || raw === "LIVE") {
    if (closesAt) {
      const diffMs = closesAt.getTime() - now;
      if (diffMs <= 0) {
        return { key: "COMPLETED", label: "CLOSED", isEndingSoon: false };
      }
      if (diffMs <= 2 * 60 * 60 * 1000) {
        return { key: "ENDING SOON", label: "ENDING SOON", isEndingSoon: true };
      }
    }
    return { key: "LIVE", label: "LIVE", isEndingSoon: false };
  }

  return { key: raw || "LIVE", label: raw || "LIVE", isEndingSoon: false };
}

// Helper to format remaining time or conclusion description
export function formatAuctionTimeline(auction) {
  if (!auction) return "—";
  const mapped = mapAuctionStatus(auction);
  const closesAt = toDate(auction.closes_at || auction.end_time);
  const startAt = toDate(auction.start_at || auction.start_time);
  const now = Date.now();

  if (mapped.key === "CANCELLED") {
    return "Cancelled";
  }

  if (mapped.key === "UPCOMING") {
    if (startAt) {
      const diffMs = startAt.getTime() - now;
      if (diffMs > 0) {
        const hours = Math.floor(diffMs / (1000 * 60 * 60));
        const days = Math.floor(hours / 24);
        if (days > 0) return `Starts in ${days}d ${hours % 24}h`;
        const mins = Math.floor((diffMs / (1000 * 60)) % 60);
        return `Starts in ${hours}h ${mins}m`;
      }
      return `Starts ${formatDate(startAt)}`;
    }
    return "Upcoming";
  }

  if (mapped.key === "COMPLETED") {
    return closesAt ? `Ended ${formatDate(closesAt)}` : "Closed";
  }

  if (closesAt) {
    const diffMs = closesAt.getTime() - now;
    if (diffMs <= 0) return "Ended";
    const totalMins = Math.floor(diffMs / (1000 * 60));
    const hours = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    if (hours > 0) {
      return `${String(hours).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m remaining`;
    }
    return `${mins}m remaining`;
  }

  return "Live";
}

export default function AdminAuctionsView({
  auctions: initialAuctions,
  loading: initialLoading,
  error: initialError,
  onRefresh,
  onNavigateOrder,
  onNavigateEscrow,
  onNavigateSeller,
}) {
  // Local state for self-fetching if needed
  const [localAuctions, setLocalAuctions] = useState(initialAuctions || []);
  const [localLoading, setLocalLoading] = useState(Boolean(initialLoading));
  const [localError, setLocalError] = useState(initialError || null);
  const [lastUpdated, setLastUpdated] = useState(Date.now());

  // Filter and Search states
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sellerFilter, setSellerFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("30");
  const [sortMode, setSortMode] = useState("NEWEST");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [autoRefreshActive, setAutoRefreshActive] = useState(true);

  // Drawer state
  const [selectedAuctionId, setSelectedAuctionId] = useState(null);
  const [selectedAuctionSummary, setSelectedAuctionSummary] = useState(null);

  // Synchronize with parent props
  useEffect(() => {
    if (initialAuctions !== undefined) {
      setLocalAuctions(Array.isArray(initialAuctions) ? initialAuctions : []);
      setLastUpdated(Date.now());
    }
  }, [initialAuctions]);

  useEffect(() => {
    if (initialLoading !== undefined) {
      setLocalLoading(initialLoading);
    }
  }, [initialLoading]);

  useEffect(() => {
    if (initialError !== undefined) {
      setLocalError(initialError);
    }
  }, [initialError]);

  // Fetch handler
  const fetchAuctionsData = useCallback(async () => {
    setLocalLoading(true);
    setLocalError(null);
    try {
      if (onRefresh) {
        await onRefresh();
      } else {
        const res = await getAdminAuctions();
        if (Array.isArray(res.data)) {
          setLocalAuctions(res.data);
        } else if (res.data && Array.isArray(res.data.auctions)) {
          setLocalAuctions(res.data.auctions);
        } else {
          setLocalAuctions([]);
        }
      }
      setLastUpdated(Date.now());
    } catch (err) {
      console.error("Failed to load admin auctions:", err);
      setLocalError(err?.response?.data?.error || "Failed to load auctions from backend API.");
    } finally {
      setLocalLoading(false);
    }
  }, [onRefresh]);

  // Initial load if no auctions passed
  useEffect(() => {
    if (initialAuctions === undefined) {
      fetchAuctionsData();
    }
  }, [initialAuctions, fetchAuctionsData]);

  // Auto-refresh timer (10 seconds)
  useEffect(() => {
    if (!autoRefreshActive) return;
    const interval = setInterval(() => {
      fetchAuctionsData();
    }, 10000);
    return () => clearInterval(interval);
  }, [autoRefreshActive, fetchAuctionsData]);

  const auctionsList = localAuctions;

  // Derive unique sellers list for filter dropdown
  const uniqueSellers = useMemo(() => {
    const sellers = new Set();
    auctionsList.forEach((a) => {
      if (a.seller_id) sellers.add(a.seller_id);
    });
    return Array.from(sellers);
  }, [auctionsList]);

  // Dynamic KPI Metrics calculated from live backend data
  const metrics = useMemo(() => {
    const total = auctionsList.length;
    let live = 0;
    let upcoming = 0;
    let endingSoon = 0;
    let completed = 0;
    let cancelled = 0;
    let totalLiquidity = 0;

    auctionsList.forEach((a) => {
      const { key, isEndingSoon } = mapAuctionStatus(a);
      if (key === "LIVE") live += 1;
      if (key === "UPCOMING") upcoming += 1;
      if (key === "ENDING SOON" || isEndingSoon) endingSoon += 1;
      if (key === "COMPLETED") completed += 1;
      if (key === "CANCELLED") cancelled += 1;

      const price = Number(a.starting_price || 0);
      if (!Number.isNaN(price)) {
        totalLiquidity += price;
      }
    });

    const livePct = total > 0 ? Math.round((live / total) * 100) : 0;
    const upcomingPct = total > 0 ? Math.round((upcoming / total) * 100) : 0;
    const endingSoonPct = total > 0 ? Math.round((endingSoon / total) * 100) : 0;
    const completedPct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const cancelledPct = total > 0 ? Math.max(0, 100 - (livePct + upcomingPct + endingSoonPct + completedPct)) : 0;

    return {
      total,
      live,
      upcoming,
      endingSoon,
      completed,
      cancelled,
      totalLiquidity,
      livePct,
      upcomingPct,
      endingSoonPct,
      completedPct,
      cancelledPct,
    };
  }, [auctionsList]);

  // Filtering logic
  const filteredAuctions = useMemo(() => {
    return auctionsList.filter((item) => {
      const mapped = mapAuctionStatus(item);

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesId = String(item.id || "").toLowerCase().includes(q);
        const matchesTitle = String(item.title || "").toLowerCase().includes(q);
        const matchesSeller = String(item.seller_id || "").toLowerCase().includes(q);
        const matchesDesc = String(item.description || "").toLowerCase().includes(q);
        if (!matchesId && !matchesTitle && !matchesSeller && !matchesDesc) {
          return false;
        }
      }

      // Status Filter
      if (statusFilter !== "ALL") {
        if (mapped.key.toUpperCase() !== statusFilter.toUpperCase()) {
          return false;
        }
      }

      // Seller Filter
      if (sellerFilter !== "ALL") {
        if (String(item.seller_id) !== String(sellerFilter)) {
          return false;
        }
      }

      // Date Range Filter (based on created_at)
      if (dateFilter !== "all") {
        const created = toDate(item.created_at);
        if (created) {
          const daysAgo = (Date.now() - created.getTime()) / (1000 * 60 * 60 * 24);
          if (daysAgo > Number(dateFilter)) {
            return false;
          }
        }
      }

      return true;
    });
  }, [auctionsList, searchQuery, statusFilter, sellerFilter, dateFilter]);

  // Sort logic
  const sortedAuctions = useMemo(() => {
    const list = [...filteredAuctions];
    if (sortMode === "HIGHEST_STARTING") {
      list.sort((a, b) => Number(b.starting_price || 0) - Number(a.starting_price || 0));
    } else if (sortMode === "LOWEST_STARTING") {
      list.sort((a, b) => Number(a.starting_price || 0) - Number(b.starting_price || 0));
    } else if (sortMode === "CLOSING_SOON") {
      list.sort((a, b) => {
        const tA = toDate(a.closes_at || a.end_time)?.getTime() || Infinity;
        const tB = toDate(b.closes_at || b.end_time)?.getTime() || Infinity;
        return tA - tB;
      });
    } else {
      // NEWEST
      list.sort((a, b) => {
        const tA = toDate(a.created_at || a.start_at)?.getTime() || 0;
        const tB = toDate(b.created_at || b.start_at)?.getTime() || 0;
        return tB - tA;
      });
    }
    return list;
  }, [filteredAuctions, sortMode]);

  // Pagination calculation
  const totalItems = sortedAuctions.length;
  const totalPages = Math.ceil(totalItems / rowsPerPage) || 1;
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedAuctions = useMemo(() => {
    const start = (safeCurrentPage - 1) * rowsPerPage;
    return sortedAuctions.slice(start, start + rowsPerPage);
  }, [sortedAuctions, safeCurrentPage, rowsPerPage]);

  const handleResetFilters = () => {
    setSearchQuery("");
    setStatusFilter("ALL");
    setSellerFilter("ALL");
    setDateFilter("30");
    setSortMode("NEWEST");
    setCurrentPage(1);
  };

  const handleRowClick = (auctionItem) => {
    setSelectedAuctionId(auctionItem.id);
    setSelectedAuctionSummary(auctionItem);
  };

  // Helper Badge Renderers matching the existing Admin styling system
  const renderStatusBadge = (statusKey) => {
    switch (statusKey) {
      case "LIVE":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[9px] font-bold bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00453D] animate-pulse"></span>
            LIVE
          </span>
        );
      case "ENDING SOON":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded font-mono text-[9px] font-bold bg-[#2B3B4C] text-white">
            ENDING SOON
          </span>
        );
      case "COMPLETED":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded font-mono text-[9px] font-bold bg-[#F0F5FA] text-[#1E40AF] border border-[#D0E2FF]">
            COMPLETED
          </span>
        );
      case "UPCOMING":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded font-mono text-[9px] font-bold bg-[#E8F1FF] text-[#1E40AF]">
            UPCOMING
          </span>
        );
      case "CANCELLED":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded font-mono text-[9px] font-bold bg-[#FDF2F2] text-[#BA1A1A] border border-[#F8B4B4]">
            CANCELLED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded font-mono text-[9px] font-bold bg-[#F1F5F9] text-[#475569]">
            {statusKey}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* ========================================================================= */}
      {/* PAGE HEADER */}
      {/* ========================================================================= */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider mb-1">
            MARKETPLACE / <span className="text-[#00453D]">AUCTIONS</span>
          </div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-heading text-2xl font-bold text-[#0B1C30]">Auctions</h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00453D] animate-pulse"></span>
              LIVE PIPELINE
            </span>
          </div>
          <p className="font-body text-xs text-[#5D5E61] mt-0.5">
            Monitor live auctions, bidding activity, auction lifecycle, and marketplace outcomes.
          </p>
        </div>

        {/* Top-Right Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F0F5FA] border border-[#E2E2E5] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#00453D]">
            <span>Updated: {new Date(lastUpdated).toLocaleTimeString()}</span>
          </div>

          <button
            type="button"
            onClick={fetchAuctionsData}
            disabled={localLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E2E5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF] transition-colors shadow-xs disabled:opacity-50"
          >
            <ClockIcon width={13} height={13} className={`text-[#5D5E61] ${localLoading ? "animate-spin" : ""}`} />
            <span>{localLoading ? "Loading..." : "Refresh"}</span>
          </button>

          <button
            type="button"
            onClick={() => exportAuctionsToCSV(auctionsList)}
            disabled={auctionsList.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00453D] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs disabled:opacity-50"
          >
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* ERROR BANNER */}
      {/* ========================================================================= */}
      {localError && (
        <div className="rounded-xl border border-[#F8B4B4] bg-[#FDF2F2] p-4 flex items-center justify-between text-xs text-[#BA1A1A]">
          <div className="flex items-center gap-2">
            <AlertTriangleIcon width={16} height={16} className="shrink-0" />
            <span className="font-semibold">{localError}</span>
          </div>
          <button
            type="button"
            onClick={fetchAuctionsData}
            className="px-3 py-1 bg-white border border-[#F8B4B4] text-[#BA1A1A] font-bold rounded hover:bg-rose-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. KPI CARDS (6 CARDS POWERED BY REAL BACKEND DATA) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* TOTAL AUCTIONS */}
        <div className="rounded-xl border border-[#E2E2E5] bg-white p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase tracking-wider">
              TOTAL AUCTIONS
            </span>
            <span className="text-[#5D5E61] text-xs">⚡</span>
          </div>
          <div>
            <div className="font-heading text-2xl font-bold text-[#0B1C30] leading-tight">
              {metrics.total}
            </div>
            <p className="font-body text-[10px] text-[#5D5E61] mt-0.5">Active & historical catalog</p>
          </div>
        </div>

        {/* LIVE NOW */}
        <div className="rounded-xl border border-[#E2E2E5] bg-white p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase tracking-wider">
              LIVE NOW
            </span>
            <span className="h-2 w-2 rounded-full bg-[#00453D] animate-pulse"></span>
          </div>
          <div>
            <div className="font-heading text-2xl font-bold text-[#00453D] leading-tight">
              {metrics.live}
            </div>
            <p className="font-body text-[10px] text-[#5D5E61] mt-0.5">Active real-time rooms</p>
          </div>
        </div>

        {/* UPCOMING */}
        <div className="rounded-xl border border-[#E2E2E5] bg-white p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase tracking-wider">
              UPCOMING
            </span>
            <ClockIcon width={12} height={12} className="text-[#5D5E61]" />
          </div>
          <div>
            <div className="font-heading text-2xl font-bold text-[#0B1C30] leading-tight">
              {metrics.upcoming}
            </div>
            <p className="font-body text-[10px] text-[#5D5E61] mt-0.5">Scheduled catalogue lots</p>
          </div>
        </div>

        {/* ENDING SOON */}
        <div className="rounded-xl border border-[#E2E2E5] bg-white p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase tracking-wider">
              ENDING SOON
            </span>
            <span className="text-xs">⏱️</span>
          </div>
          <div>
            <div className="font-heading text-2xl font-bold text-[#0B1C30] leading-tight">
              {metrics.endingSoon}
            </div>
            <p className="font-body text-[10px] text-[#5D5E61] mt-0.5">Closing within &lt; 2 hrs</p>
          </div>
        </div>

        {/* COMPLETED */}
        <div className="rounded-xl border border-[#E2E2E5] bg-white p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase tracking-wider">
              COMPLETED
            </span>
            <ShieldCheckIcon width={12} height={12} className="text-[#5D5E61]" />
          </div>
          <div>
            <div className="font-heading text-2xl font-bold text-[#0B1C30] leading-tight">
              {metrics.completed}
            </div>
            <p className="font-body text-[10px] text-[#5D5E61] mt-0.5">Settled & ordered</p>
          </div>
        </div>

        {/* CANCELLED */}
        <div className="rounded-xl border border-[#E2E2E5] bg-white p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase tracking-wider">
              CANCELLED
            </span>
            <span className="text-[#BA1A1A] font-bold text-xs">⊗</span>
          </div>
          <div>
            <div className="font-heading text-2xl font-bold text-[#BA1A1A] leading-tight">
              {metrics.cancelled}
            </div>
            <p className="font-body text-[10px] text-[#5D5E61] mt-0.5">Withdrawn / voided</p>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. AUCTION ACTIVITY & LIFECYCLE VELOCITY OVERVIEW */}
      {/* ========================================================================= */}
      <div className="rounded-xl border border-[#E2E2E5] bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-heading text-sm font-bold text-[#0B1C30]">
              Auction Activity & Lifecycle Velocity
            </h3>
            <p className="font-body text-xs text-[#5D5E61] mt-0.5">
              Real-time auction stages and active liquidity distribution across catalog.
            </p>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-3 flex-wrap font-mono text-[10px] text-[#5D5E61]">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-[#D0E2FF]"></span>
              <span>Upcoming ({metrics.upcomingPct}%)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-[#00453D]"></span>
              <span>Live ({metrics.livePct}%)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-[#2B3B4C]"></span>
              <span>Ending Soon ({metrics.endingSoonPct}%)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-[#B8D5FF]"></span>
              <span>Completed ({metrics.completedPct}%)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-[#BA1A1A]"></span>
              <span>Cancelled ({metrics.cancelledPct}%)</span>
            </div>
          </div>
        </div>

        {/* Multi-segment Horizontal Progress Bar */}
        <div className="h-2 w-full rounded-full bg-[#F0F2F5] overflow-hidden flex">
          <div style={{ width: `${metrics.upcomingPct}%` }} className="bg-[#D0E2FF] h-full" title={`Upcoming ${metrics.upcomingPct}%`}></div>
          <div style={{ width: `${metrics.livePct}%` }} className="bg-[#00453D] h-full" title={`Live ${metrics.livePct}%`}></div>
          <div style={{ width: `${metrics.endingSoonPct}%` }} className="bg-[#2B3B4C] h-full" title={`Ending Soon ${metrics.endingSoonPct}%`}></div>
          <div style={{ width: `${metrics.completedPct}%` }} className="bg-[#B8D5FF] h-full" title={`Completed ${metrics.completedPct}%`}></div>
          <div style={{ width: `${metrics.cancelledPct}%` }} className="bg-[#BA1A1A] h-full" title={`Cancelled ${metrics.cancelledPct}%`}></div>
        </div>

        {/* 4 Bottom Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-[#F0F2F5]">
          <div>
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase tracking-wider block">
              ACTIVE AUCTIONS
            </span>
            <span className="font-heading text-base font-bold text-[#0B1C30]">
              {metrics.live} Lots
            </span>
          </div>

          <div>
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase tracking-wider block">
              SCHEDULED UPCOMING
            </span>
            <span className="font-heading text-base font-bold text-[#0B1C30]">
              {metrics.upcoming} Lots
            </span>
          </div>

          <div>
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase tracking-wider block">
              STARTING LIQUIDITY
            </span>
            <span className="font-heading text-base font-bold text-[#00453D]">
              {formatCurrency(metrics.totalLiquidity)}
            </span>
          </div>

          <div>
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase tracking-wider block">
              ENDING WITHIN 2 HOURS
            </span>
            <span className="font-heading text-base font-bold text-[#0B1C30]">
              {metrics.endingSoon} Lots Active
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. SEARCH + FILTERS */}
      {/* ========================================================================= */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#6F7976]">
            <SearchIcon width={14} height={14} />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by auction ID, item title, seller..."
            className="w-full rounded-lg border border-[#E2E2E5] bg-white py-2 pl-9 pr-3 text-xs text-[#0B1C30] placeholder-[#6F7976] focus:border-[#00453D] focus:outline-none focus:ring-1 focus:ring-[#00453D]"
          />
        </div>

        {/* Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded-lg border border-[#E2E2E5] bg-white px-3 py-2 text-xs font-medium text-[#0B1C30] focus:border-[#00453D] focus:outline-none"
          >
            <option value="ALL">Status: All</option>
            <option value="LIVE">Live</option>
            <option value="UPCOMING">Upcoming</option>
            <option value="ENDING SOON">Ending Soon</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          {/* Seller */}
          <select
            value={sellerFilter}
            onChange={(e) => {
              setSellerFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded-lg border border-[#E2E2E5] bg-white px-3 py-2 text-xs font-medium text-[#0B1C30] focus:border-[#00453D] focus:outline-none"
          >
            <option value="ALL">Seller: All Sellers</option>
            {uniqueSellers.map((sellerId) => (
              <option key={sellerId} value={sellerId}>
                Seller {shortId(sellerId)}
              </option>
            ))}
          </select>

          {/* Date Range */}
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-lg border border-[#E2E2E5] bg-white px-3 py-2 text-xs font-medium text-[#0B1C30] focus:border-[#00453D] focus:outline-none"
          >
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
            <option value="all">All Time</option>
          </select>

          {/* Sort */}
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value)}
            className="rounded-lg border border-[#E2E2E5] bg-white px-3 py-2 text-xs font-medium text-[#0B1C30] focus:border-[#00453D] focus:outline-none"
          >
            <option value="NEWEST">Sort: Newest First</option>
            <option value="CLOSING_SOON">Sort: Closing Soon</option>
            <option value="HIGHEST_STARTING">Sort: Highest Starting Price</option>
            <option value="LOWEST_STARTING">Sort: Lowest Starting Price</option>
          </select>

          {/* Reset */}
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-3 py-2 rounded-lg border border-[#E2E2E5] bg-white text-xs font-bold text-[#6F7976] hover:text-[#00453D] hover:bg-[#F8F9FF] transition-colors"
          >
            RESET
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. AUCTION RECORDS TABLE */}
      {/* ========================================================================= */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[#5D5E61] px-1">
          <div className="flex items-center gap-1.5 font-medium">
            <span className="font-heading font-bold text-sm text-[#0B1C30]">Auction Records</span>
            <span className="text-[#6F7976]">●</span>
            <span className="font-mono text-[11px]">
              Showing {totalItems === 0 ? 0 : (safeCurrentPage - 1) * rowsPerPage + 1}-
              {Math.min(safeCurrentPage * rowsPerPage, totalItems)} of {totalItems} auctions
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span>Auto-refresh (10s)</span>
            <button
              type="button"
              onClick={() => setAutoRefreshActive(!autoRefreshActive)}
              className={`h-4 w-7 rounded-full transition-colors relative flex items-center ${
                autoRefreshActive ? "bg-[#00453D]" : "bg-[#E2E2E5]"
              }`}
            >
              <span
                className={`h-3 w-3 rounded-full bg-white transition-transform ${
                  autoRefreshActive ? "translate-x-3.5" : "translate-x-0.5"
                }`}
              ></span>
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E2E5] bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E2E5] bg-[#F8F9FF] text-[#6F7976] font-mono text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">AUCTION ID</th>
                  <th className="py-3 px-4">ITEM / AUCTION</th>
                  <th className="py-3 px-4">SELLER</th>
                  <th className="py-3 px-3">STARTING PRICE</th>
                  <th className="py-3 px-3">STATUS</th>
                  <th className="py-3 px-4">TIMELINE / CLOSES</th>
                  <th className="py-3 px-4">CREATED</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F2F5]">
                {localLoading && paginatedAuctions.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#6F7976]">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#00453D] border-t-transparent"></div>
                        <span className="font-semibold text-xs text-[#0B1C30]">Loading auctions from backend...</span>
                      </div>
                    </td>
                  </tr>
                )}

                {!localLoading && paginatedAuctions.map((item) => {
                  const mapped = mapAuctionStatus(item);
                  const isLive = mapped.key === "LIVE";
                  const isCancelled = mapped.key === "CANCELLED";
                  const timelineText = formatAuctionTimeline(item);

                  return (
                    <tr
                      key={item.id}
                      onClick={() => handleRowClick(item)}
                      className="cursor-pointer transition-colors hover:bg-[#F8F9FF]"
                    >
                      {/* AUCTION ID */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-mono font-bold text-xs text-[#00453D]">
                          #{shortId(item.id, 8)}
                        </span>
                      </td>

                      {/* ITEM / AUCTION */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 min-w-[200px]">
                          <AuctionThumbnail src={item.image_url} title={item.title} />
                          <div className="flex flex-col">
                            <span className="font-bold text-[#0B1C30] hover:text-[#00453D] line-clamp-1">
                              {item.title || "Untitled Auction Lot"}
                            </span>
                            {item.description && (
                              <span className="font-body text-[10px] text-[#6F7976] line-clamp-1">
                                {item.description}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* SELLER */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-bold text-[#0B1C30]">
                            Seller #{shortId(item.seller_id, 6)}
                          </span>
                          <span className="font-mono text-[10px] text-[#6F7976]">
                            {shortId(item.seller_id, 12)}
                          </span>
                        </div>
                      </td>

                      {/* STARTING PRICE */}
                      <td className="py-3 px-3 font-medium text-[#3F4946] whitespace-nowrap">
                        {formatCurrency(item.starting_price)}
                      </td>

                      {/* STATUS BADGE */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {renderStatusBadge(mapped.key)}
                      </td>

                      {/* TIMELINE / CLOSES */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span
                            className={`font-mono text-[11px] ${
                              isCancelled
                                ? "text-[#BA1A1A] font-medium"
                                : isLive
                                ? "text-[#00453D] font-bold"
                                : "text-[#5D5E61]"
                            }`}
                          >
                            {timelineText}
                          </span>
                          <span className="font-mono text-[9px] text-[#6F7976]">
                            {formatDate(item.closes_at || item.end_time)}
                          </span>
                        </div>
                      </td>

                      {/* CREATED TIME */}
                      <td className="py-3 px-4 whitespace-nowrap font-mono text-[10px] text-[#6F7976]">
                        {formatDate(item.created_at)}
                      </td>
                    </tr>
                  );
                })}

                {!localLoading && paginatedAuctions.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#6F7976]">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <PackageIcon width={24} height={24} className="text-[#A0AEC0]" />
                        <p className="font-medium text-xs">No auctions found matching your search criteria.</p>
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="mt-1 text-xs font-bold text-[#00453D] hover:underline"
                        >
                          Reset filters
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* ========================================================================= */}
          {/* 6. PAGINATION FOOTER */}
          {/* ========================================================================= */}
          <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 border-t border-[#E2E2E5] bg-white gap-3 text-xs">
            <div className="text-[#5D5E61] font-mono text-[11px]">
              Showing {totalItems === 0 ? 0 : (safeCurrentPage - 1) * rowsPerPage + 1}-
              {Math.min(safeCurrentPage * rowsPerPage, totalItems)} of {totalItems} auctions
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-[#5D5E61] text-xs">
                <span>Rows per page:</span>
                <select
                  value={rowsPerPage}
                  onChange={(e) => {
                    setRowsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="rounded border border-[#E2E2E5] bg-white px-2 py-1 text-xs text-[#0B1C30] focus:outline-none"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="flex items-center gap-1 font-mono text-xs">
                <button
                  type="button"
                  disabled={safeCurrentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="flex h-7 w-7 items-center justify-center rounded border border-[#E2E2E5] text-[#5D5E61] hover:bg-[#F8F9FF] disabled:opacity-30 disabled:pointer-events-none"
                >
                  ‹
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  className={`flex h-7 w-7 items-center justify-center rounded font-bold transition-colors ${
                    safeCurrentPage === 1
                      ? "bg-[#00453D] text-white"
                      : "border border-[#E2E2E5] text-[#0B1C30] hover:bg-[#F8F9FF]"
                  }`}
                >
                  1
                </button>

                {totalPages >= 2 && (
                  <button
                    type="button"
                    onClick={() => setCurrentPage(2)}
                    className={`flex h-7 w-7 items-center justify-center rounded font-bold transition-colors ${
                      safeCurrentPage === 2
                        ? "bg-[#00453D] text-white"
                        : "border border-[#E2E2E5] text-[#0B1C30] hover:bg-[#F8F9FF]"
                    }`}
                  >
                    2
                  </button>
                )}

                {totalPages >= 3 && (
                  <button
                    type="button"
                    onClick={() => setCurrentPage(3)}
                    className={`flex h-7 w-7 items-center justify-center rounded font-bold transition-colors ${
                      safeCurrentPage === 3
                        ? "bg-[#00453D] text-white"
                        : "border border-[#E2E2E5] text-[#0B1C30] hover:bg-[#F8F9FF]"
                    }`}
                  >
                    3
                  </button>
                )}

                {totalPages > 4 && <span className="px-1 text-[#6F7976]">...</span>}

                {totalPages > 3 && (
                  <button
                    type="button"
                    onClick={() => setCurrentPage(totalPages)}
                    className={`flex h-7 w-7 items-center justify-center rounded font-bold transition-colors ${
                      safeCurrentPage === totalPages
                        ? "bg-[#00453D] text-white"
                        : "border border-[#E2E2E5] text-[#0B1C30] hover:bg-[#F8F9FF]"
                    }`}
                  >
                    {totalPages}
                  </button>
                )}

                <button
                  type="button"
                  disabled={safeCurrentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="flex h-7 w-7 items-center justify-center rounded border border-[#E2E2E5] text-[#5D5E61] hover:bg-[#F8F9FF] disabled:opacity-30 disabled:pointer-events-none"
                >
                  ›
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 6. RIGHT-SIDE AUCTION DETAIL DRAWER */}
      {/* ========================================================================= */}
      <AdminAuctionDetailDrawer
        auctionId={selectedAuctionId}
        summaryAuction={selectedAuctionSummary}
        isOpen={Boolean(selectedAuctionId)}
        onClose={() => {
          setSelectedAuctionId(null);
          setSelectedAuctionSummary(null);
        }}
        onAuctionCancelled={() => {
          fetchAuctionsData();
        }}
        onNavigateOrder={(orderId) => {
          setSelectedAuctionId(null);
          setSelectedAuctionSummary(null);
          if (onNavigateOrder) onNavigateOrder(orderId);
        }}
        onNavigateEscrow={(escrowId) => {
          setSelectedAuctionId(null);
          setSelectedAuctionSummary(null);
          if (onNavigateEscrow) onNavigateEscrow(escrowId);
        }}
        onNavigateSeller={(seller) => {
          setSelectedAuctionId(null);
          setSelectedAuctionSummary(null);
          if (onNavigateSeller) onNavigateSeller(seller);
        }}
      />
    </div>
  );
}
