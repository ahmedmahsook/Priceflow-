import React, { useEffect, useState, useCallback } from "react";
import {
  getAdminUsers,
  getAdminAuctions,
  cancelAdminAuction,
  getAdminOrders,
  getAdminPlatformWallet,
  getAdminPlatformTransactions,
  getAdminFinancialAnalytics,
  getAdminEscrows,
  getAdminDisputes,
} from "../api/admin";
import { getMatches } from "../api/auctions";
import { useAuth } from "../hooks/useAuth";
import StatusBadge from "../components/ui/StatusBadge";
import AdminLayout from "../components/layout/AdminLayout";
import AdminOrderDetailDrawer from "../components/admin/AdminOrderDetailDrawer";
import AdminUsersView from "../components/admin/AdminUsersView";
import AdminWalletView from "../components/admin/AdminWalletView";
import AdminDisputesView from "../components/admin/AdminDisputesView";
import AdminRolesView from "../components/admin/AdminRolesView";
import AdminPermissionsView from "../components/admin/AdminPermissionsView";
import AdminAuctionsView from "../components/admin/AdminAuctionsView";
import AdminEscrowView from "../components/admin/AdminEscrowView";
import AuctionStatusChart from "../components/dashboard/AuctionStatusChart";
import MatchActivityChart from "../components/dashboard/MatchActivityChart";
import {
  ShieldCheckIcon,
  ClockIcon,
  UserIcon,
  TrendingUpIcon,
  ArrowRightIcon,
  LockIcon,
  AlertTriangleIcon,
  PackageIcon,
  HelpCircleIcon,
  SearchIcon,
  ExternalLinkIcon,
  CreditCardIcon,
} from "../components/ui/icons";
import { Link, useSearchParams } from "react-router-dom";
import { formatDate, formatCurrency, shortId, formatUserDisplay } from "../utils/formatters";

function AdminThumbnail({ src, title }) {
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [src]);

  const showImage = Boolean(src) && !imgErr;

  return (
    <div className="h-8 w-8 shrink-0 overflow-hidden rounded bg-[#E2E8F0] flex items-center justify-center text-[#00453D] text-[10px] font-bold font-mono">
      {showImage ? (
        <img
          src={src}
          alt={title || "Thumbnail"}
          onError={() => setImgErr(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <PackageIcon width={16} height={16} className="text-[#00453D]" />
      )}
    </div>
  );
}

// Client-side CSV Exporter for Live Orders
function exportOrdersToCSV(ordersList) {
  if (!ordersList || ordersList.length === 0) return;
  const headers = [
    "Order ID",
    "Auction ID",
    "Match ID",
    "Buyer ID",
    "Seller ID",
    "Amount",
    "Currency",
    "Order Status",
    "Carrier",
    "Tracking Number",
    "Created Date",
  ];
  const rows = ordersList.map((o) => [
    `"${o.order_id || o.id || ""}"`,
    `"${o.auction_id || ""}"`,
    `"${o.match_id || ""}"`,
    `"${o.buyer_id || ""}"`,
    `"${o.seller_id || ""}"`,
    o.amount || 0,
    `"${o.currency || "INR"}"`,
    `"${o.status || "CONFIRMED"}"`,
    `"${o.carrier || ""}"`,
    `"${o.tracking_number || ""}"`,
    `"${o.created_at || ""}"`,
  ]);

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `priceflow_orders_export_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

const ADMIN_TAB_ORDER = [
  "dashboard",
  "auctions",
  "orders",
  "escrow",
  "wallet",
  "users",
  "disputes",
  "roles",
  "permissions",
];

const ADMIN_TAB_PERMISSIONS = {
  dashboard: ["DASHBOARD_VIEW"],
  auctions: ["AUCTION_VIEW"],
  orders: ["ORDER_VIEW"],
  escrow: ["ESCROW_VIEW"],
  wallet: ["WALLET_VIEW", "TRANSACTION_VIEW"],
  users: ["USER_VIEW"],
  disputes: ["DISPUTE_VIEW"],
  roles: ["ROLE_VIEW"],
  permissions: ["PERMISSION_VIEW"],
};

export default function AdminPage() {
  const { user, permissions, hasPermission, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const isSuperAdmin = Boolean(user?.is_admin);

  const hasTabAccess = useCallback(
    (tab) => {
      if (!tab) return false;
      if (isSuperAdmin) return true;

      const required = ADMIN_TAB_PERMISSIONS[tab];
      if (!required) return false;

      return required.some((perm) => hasPermission(perm));
    },
    [isSuperAdmin, hasPermission]
  );

  const getFirstPermittedTab = useCallback(() => {
    if (isSuperAdmin) return "dashboard";
    return ADMIN_TAB_ORDER.find((tab) => hasTabAccess(tab)) || null;
  }, [isSuperAdmin, hasTabAccess]);

  const hasAnyAdminPermission = isSuperAdmin || Boolean(getFirstPermittedTab());

  // Tab management ("dashboard" | "orders" | "auctions" | "users" | "escrow" | "wallet" | "disputes" | "roles" | "permissions")
  const requestedTab = searchParams.get("tab");
  const initialTab =
    requestedTab && hasTabAccess(requestedTab)
      ? requestedTab
      : getFirstPermittedTab();
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    if (authLoading) return;

    const requested = searchParams.get("tab");
    const nextTab =
      requested && hasTabAccess(requested)
        ? requested
        : getFirstPermittedTab();

    setActiveTab((current) => (current === nextTab ? current : nextTab));

    if (nextTab && requested !== nextTab) {
      setSearchParams({ tab: nextTab }, { replace: true });
    }
  }, [authLoading, permissions, user?.is_admin, searchParams, setSearchParams, hasTabAccess, getFirstPermittedTab]);

  const [users, setUsers] = useState([]);
  const [auctions, setAuctions] = useState([]);
  const [matches, setMatches] = useState([]);
  const [orders, setOrders] = useState([]);
  const [walletData, setWalletData] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [financialData, setFinancialData] = useState(null);
  const [escrows, setEscrows] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionMsg, setActionMsg] = useState(null);

  // Filter states for Orders Page
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [escrowFilter, setEscrowFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("all");
  const [sortBy, setSortBy] = useState("NEWEST");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Drawer state for Order Detail Right-Side Drawer
  const [selectedOrderForDrawer, setSelectedOrderForDrawer] = useState(null);

  const handleOpenOrderDrawer = (orderObj) => {
    setSelectedOrderForDrawer(orderObj);
    const orderId = orderObj.order_id || orderObj.id;
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      params.set("tab", "orders");
      if (orderId) params.set("order", orderId);
      return params;
    });
  };

  const handleCloseOrderDrawer = () => {
    setSelectedOrderForDrawer(null);
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      params.delete("order");
      return params;
    });
  };

  const handleTabChange = (tabKey) => {
    if (!hasTabAccess(tabKey)) return;

    setActiveTab(tabKey);
    setSearchParams({ tab: tabKey });
  };

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, aRes, mRes, oRes, wRes, tRes, fRes, eRes, dRes] = await Promise.allSettled([
        getAdminUsers(),
        getAdminAuctions(),
        getMatches(),
        getAdminOrders(),
        getAdminPlatformWallet(),
        getAdminPlatformTransactions(),
        getAdminFinancialAnalytics(),
        getAdminEscrows(),
        getAdminDisputes(),
      ]);

      if (uRes.status === "fulfilled" && Array.isArray(uRes.value.data)) {
        setUsers(uRes.value.data);
      }
      if (aRes.status === "fulfilled" && Array.isArray(aRes.value.data)) {
        setAuctions(aRes.value.data);
      }
      if (mRes.status === "fulfilled" && Array.isArray(mRes.value.data)) {
        setMatches(mRes.value.data);
      }
      if (oRes.status === "fulfilled" && Array.isArray(oRes.value.data)) {
        setOrders(oRes.value.data);
      }
      if (wRes.status === "fulfilled" && wRes.value.data) {
        setWalletData(wRes.value.data);
      }
      if (tRes.status === "fulfilled" && tRes.value.data) {
        const txData = tRes.value.data;
        if (Array.isArray(txData)) {
          setTransactions(txData);
        } else if (Array.isArray(txData.transactions)) {
          setTransactions(txData.transactions);
        } else {
          setTransactions([]);
        }
      }
      if (fRes.status === "fulfilled" && fRes.value.data) {
        setFinancialData(fRes.value.data);
      }
      if (eRes.status === "fulfilled" && Array.isArray(eRes.value.data)) {
        setEscrows(eRes.value.data);
      }
      if (dRes.status === "fulfilled" && Array.isArray(dRes.value.data)) {
        setDisputes(dRes.value.data);
      }
    } catch (err) {
      console.error("Admin data loading error:", err);
      setError("Failed to load live admin data from gateway backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hasAnyAdminPermission) {
      loadAdminData();
    } else {
      setLoading(false);
    }
  }, [loadAdminData, hasAnyAdminPermission]);

  // Auto open drawer if ?order=ID is in URL params
  useEffect(() => {
    const orderParam = searchParams.get("order");
    if (orderParam && orders.length > 0) {
      const found = orders.find(
        (o) =>
          o.id === orderParam ||
          o.order_id === orderParam ||
          `#${o.id}` === orderParam ||
          `#${o.order_id}` === orderParam
      );
      if (found) {
        setSelectedOrderForDrawer(found);
      }
    }
  }, [searchParams, orders]);

  // Filter Orders Logic directly over live orders
  const filteredOrders = orders.filter((o) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesQuery =
      !q ||
      (o.id || o.order_id || "").toLowerCase().includes(q) ||
      (o.auction_id || "").toLowerCase().includes(q) ||
      (o.match_id || "").toLowerCase().includes(q) ||
      (o.buyer_id || "").toLowerCase().includes(q) ||
      (o.seller_id || "").toLowerCase().includes(q) ||
      (o.carrier || "").toLowerCase().includes(q) ||
      (o.tracking_number || "").toLowerCase().includes(q) ||
      (o.shipping_address || "").toLowerCase().includes(q);

    const statusUpper = (o.status || "").toUpperCase();
    const matchesStatus =
      statusFilter === "ALL" ||
      statusUpper === statusFilter ||
      (statusFilter === "DISPUTED" && (o.is_disputed || statusUpper === "DISPUTED"));

    const derivedEscrowStatus =
      statusUpper === "COMPLETED"
        ? "SETTLED"
        : statusUpper === "CANCELLED"
        ? "REFUNDED"
        : statusUpper === "SHIPPED"
        ? "PROTECTED"
        : statusUpper === "CONFIRMED"
        ? "HELD"
        : statusUpper === "DISPUTED"
        ? "FROZEN"
        : "HELD";
    const matchesEscrow =
      escrowFilter === "ALL" ||
      (o.escrow_status && (o.escrow_status || "").toUpperCase() === escrowFilter) ||
      derivedEscrowStatus === escrowFilter;

    return matchesQuery && matchesStatus && matchesEscrow;
  });

  // Sort Orders
  const sortedOrders = [...filteredOrders].sort((a, b) => {
    if (sortBy === "HIGHEST") return Number(b.amount || 0) - Number(a.amount || 0);
    if (sortBy === "OLDEST") return new Date(a.created_at || 0) - new Date(b.created_at || 0);
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  // Paginated Orders
  const totalRecords = sortedOrders.length;
  const totalPages = Math.ceil(totalRecords / rowsPerPage) || 1;
  const paginatedOrders = sortedOrders.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FF] flex items-center justify-center font-body text-[#5D5E61]">
        <div className="text-center space-y-3">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#00453D] border-t-transparent"></div>
          <p className="text-xs">Authenticating admin session…</p>
        </div>
      </div>
    );
  }

  if (!hasAnyAdminPermission) {
    return (
      <AdminLayout activeTab={activeTab} setActiveTab={handleTabChange}>
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="max-w-md text-center rounded-2xl border border-[#E2E2E5] bg-white p-8 shadow-sm">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#FDF2F2] text-[#BA1A1A]">
              <LockIcon width={22} height={22} />
            </div>
            <h1 className="font-heading text-xl font-bold text-[#0B1C30]">Access Denied</h1>
            <p className="mt-2 font-body text-sm text-[#5D5E61]">
              You do not have permission to access the PriceFlow admin area.
            </p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  // Orders KPI Metrics
  const totalOrdersKpi = orders.length;
  const activeOrdersKpi = orders.filter((o) => o.status === "CONFIRMED" || o.status === "SHIPPED").length;
  const dispatchKpi = orders.filter((o) => o.status === "CONFIRMED").length;
  const transitKpi = orders.filter((o) => o.status === "SHIPPED").length;
  const deliveredKpi = orders.filter((o) => o.status === "DELIVERED").length;
  const disputedKpi = orders.filter((o) => (o.status || "").toUpperCase() === "DISPUTED" || o.is_disputed).length;
  const settledKpi = orders.filter((o) => o.status === "COMPLETED").length;
  const cancelledKpi = orders.filter((o) => (o.status || "").toUpperCase() === "CANCELLED").length;
  const totalGmvValue = orders.reduce((sum, o) => sum + Number(o.amount || 0), 0);

  // Distribution percentages
  const totalCount = orders.length || 0;
  const confirmedPct = totalCount > 0 ? ((dispatchKpi / totalCount) * 100).toFixed(1) : "0.0";
  const transitPct = totalCount > 0 ? ((transitKpi / totalCount) * 100).toFixed(1) : "0.0";
  const deliveredPct = totalCount > 0 ? ((deliveredKpi / totalCount) * 100).toFixed(1) : "0.0";
  const completedPct = totalCount > 0 ? ((settledKpi / totalCount) * 100).toFixed(1) : "0.0";
  const disputedPct = totalCount > 0 ? ((disputedKpi / totalCount) * 100).toFixed(1) : "0.0";
  const cancelledPct = totalCount > 0 ? ((cancelledKpi / totalCount) * 100).toFixed(1) : "0.0";

  // Financial Overview numbers
  const gmvDisplay = Number(financialData?.gmv?.amount || 0);
  const revenueDisplay = Number(financialData?.platform_revenue?.amount || 0);
  const payoutDisplay = Number(financialData?.seller_payouts?.amount || 0);
  const refundDisplay = Number(financialData?.refunds?.amount || 0);
  const rechargeDisplay = Number(financialData?.wallet_recharges?.amount || 0);

  // Live auction counts
  const liveAuctionsCount = auctions.filter((a) => (a.status || "").toUpperCase() === "OPEN" || (a.status || "").toUpperCase() === "LIVE").length;

  return (
    <AdminLayout activeTab={activeTab} setActiveTab={handleTabChange}>
      <div className="space-y-6">
        {/* ========================================================================= */}
        {/* PAGE VIEW 1: DASHBOARD VIEW (activeTab === "dashboard") */}
        {/* ========================================================================= */}
        {activeTab === "dashboard" && (
          <div className="space-y-6">
            {/* Dashboard top header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider mb-1">
                  MARKETPLACE / <span className="text-[#00453D]">OVERVIEW &amp; FINANCIALS</span>
                </div>
                <h1 className="font-heading text-2xl font-bold text-[#0B1C30]">Admin Dashboard</h1>
                <p className="font-body text-xs text-[#5D5E61] mt-0.5">
                  Real-time marketplace telemetry, financial metrics, and operational overview.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={loadAdminData}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-3.5 py-1.5 font-mono text-[10px] font-bold text-[#00453D] hover:bg-[#D6EFEA] transition-colors"
                >
                  <span className={`h-2 w-2 rounded-full bg-[#00453D] ${loading ? "animate-spin" : "animate-pulse"}`}></span>
                  <span>{loading ? "SYNCING..." : "LIVE BACKEND"}</span>
                </button>
              </div>
            </div>

            {/* Error banner if any */}
            {error && (
              <div className="p-4 rounded-xl border border-[#F8B4B4] bg-[#FDF2F2] text-[#BA1A1A] text-xs font-medium">
                {error}
              </div>
            )}

            {/* 1. FINANCIAL ANALYTICS ROW (From GET /admin/analytics/financial) */}
            <div className="space-y-2">
              <span className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider block">
                FINANCIAL ANALYTICS &amp; VOLUME
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {/* GMV */}
                <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">SETTLED GMV</span>
                    <TrendingUpIcon width={14} height={14} className="text-[#00453D]" />
                  </div>
                  <div className="font-mono text-xl font-extrabold text-[#0B1C30]">
                    {formatCurrency(gmvDisplay)}
                  </div>
                  <span className="block font-body text-[10px] text-[#5D5E61] truncate">Gross Merchandise Value</span>
                </div>

                {/* PLATFORM REVENUE */}
                <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-bold text-[#00453D] uppercase">PLATFORM REVENUE</span>
                    <ShieldCheckIcon width={14} height={14} className="text-[#00453D]" />
                  </div>
                  <div className="font-mono text-xl font-extrabold text-[#00453D]">
                    {formatCurrency(revenueDisplay)}
                  </div>
                  <span className="block font-body text-[10px] text-[#005F54] font-medium truncate">Fee Collections</span>
                </div>

                {/* SELLER PAYOUTS */}
                <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">SELLER PAYOUTS</span>
                    <TrendingUpIcon width={14} height={14} className="text-[#6F7976]" />
                  </div>
                  <div className="font-mono text-xl font-extrabold text-[#0B1C30]">
                    {formatCurrency(payoutDisplay)}
                  </div>
                  <span className="block font-body text-[10px] text-[#5D5E61] truncate">Disbursed to sellers</span>
                </div>

                {/* REFUNDS */}
                <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-bold text-[#BA1A1A] uppercase">REFUNDS</span>
                    <ClockIcon width={14} height={14} className="text-[#BA1A1A]" />
                  </div>
                  <div className="font-mono text-xl font-extrabold text-[#BA1A1A]">
                    {formatCurrency(refundDisplay)}
                  </div>
                  <span className="block font-body text-[10px] text-[#BA1A1A] truncate">Buyer returns</span>
                </div>

                {/* WALLET RECHARGES */}
                <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">WALLET INFLOW</span>
                    <CreditCardIcon width={14} height={14} className="text-[#6F7976]" />
                  </div>
                  <div className="font-mono text-xl font-extrabold text-[#0B1C30]">
                    {formatCurrency(rechargeDisplay)}
                  </div>
                  <span className="block font-body text-[10px] text-[#5D5E61] truncate">Recharge volume</span>
                </div>
              </div>
            </div>

            {/* 2. OPERATIONAL OVERVIEW CARDS */}
            <div className="space-y-2">
              <span className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider block">
                MARKETPLACE OPERATIONS
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div
                  onClick={() => handleTabChange("users")}
                  className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1 cursor-pointer hover:border-[#00453D] transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">USERS</span>
                    <UserIcon width={14} height={14} className="text-[#6F7976]" />
                  </div>
                  <div className="font-mono text-2xl font-extrabold text-[#0B1C30]">{users.length}</div>
                  <span className="block font-body text-[10px] text-[#5D5E61]">View all users →</span>
                </div>

                <div
                  onClick={() => handleTabChange("auctions")}
                  className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1 cursor-pointer hover:border-[#00453D] transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">AUCTIONS</span>
                    <ClockIcon width={14} height={14} className="text-[#00453D]" />
                  </div>
                  <div className="font-mono text-2xl font-extrabold text-[#00453D] flex items-baseline gap-1.5">
                    <span>{auctions.length}</span>
                    <span className="font-mono text-xs text-[#6F7976]">({liveAuctionsCount} live)</span>
                  </div>
                  <span className="block font-body text-[10px] text-[#5D5E61]">Inspect catalog →</span>
                </div>

                <div
                  onClick={() => handleTabChange("orders")}
                  className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1 cursor-pointer hover:border-[#00453D] transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">ORDERS</span>
                    <PackageIcon width={14} height={14} className="text-[#00453D]" />
                  </div>
                  <div className="font-mono text-2xl font-extrabold text-[#0B1C30]">{orders.length}</div>
                  <span className="block font-body text-[10px] text-[#5D5E61]">Fulfillment pipeline →</span>
                </div>

                <div
                  onClick={() => handleTabChange("disputes")}
                  className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1 cursor-pointer hover:border-[#00453D] transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-bold text-[#BA1A1A] uppercase">DISPUTES</span>
                    <AlertTriangleIcon width={14} height={14} className="text-[#BA1A1A]" />
                  </div>
                  <div className="font-mono text-2xl font-extrabold text-[#BA1A1A]">{disputes.length}</div>
                  <span className="block font-body text-[10px] text-[#BA1A1A]">Active arbitration →</span>
                </div>
              </div>
            </div>

            {/* 3. MARKETPLACE ANALYTICS (Auction Status Donut & Match Activity Line Chart) */}
            <div className="space-y-2">
              <span className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider block">
                MARKETPLACE ANALYTICS
              </span>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <AuctionStatusChart auctions={auctions} loading={loading} />
                <MatchActivityChart matches={matches} loading={loading} />
              </div>
            </div>

            {/* Quick Navigation Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="rounded-xl border border-[#E2E2E5] bg-white p-5 shadow-xs flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EBF7F5] text-[#00453D]">
                    <PackageIcon width={20} height={20} className="text-[#00453D]" />
                  </div>
                  <div>
                    <h3 className="font-heading text-base font-bold text-[#0B1C30]">Marketplace Orders</h3>
                    <p className="font-body text-xs text-[#5D5E61]">Inspect fulfillment transitions, logistics carriers, and order status.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleTabChange("orders")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs shrink-0"
                >
                  <span>Orders</span>
                  <ArrowRightIcon width={14} height={14} />
                </button>
              </div>

              <div className="rounded-xl border border-[#E2E2E5] bg-white p-5 shadow-xs flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EBF7F5] text-[#00453D]">
                    <ShieldCheckIcon width={20} height={20} className="text-[#00453D]" />
                  </div>
                  <div>
                    <h3 className="font-heading text-base font-bold text-[#0B1C30]">Platform Treasury &amp; Escrow</h3>
                    <p className="font-body text-xs text-[#5D5E61]">Review platform liquid wallet balance, escrow contracts, and disbursements.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleTabChange("wallet")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs shrink-0"
                >
                  <span>Wallet</span>
                  <ArrowRightIcon width={14} height={14} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PAGE VIEW 2: ADMIN ORDERS PAGE (activeTab === "orders") */}
        {/* ========================================================================= */}
        {activeTab === "orders" && (
          <div className="space-y-5 font-body">
            {/* 1. HEADER ROW */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider mb-1">
                  <span>MARKETPLACE OPERATIONS</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-2.5 py-0.5 text-[#00453D]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#00453D] animate-pulse"></span>
                    LIVE PIPELINE
                  </span>
                  <span className="text-[#5D5E61]">Backend Connected</span>
                </div>
                <h1 className="font-heading text-2xl font-bold text-[#0B1C30]">
                  Orders
                </h1>
                <p className="font-body text-xs text-[#5D5E61] mt-0.5">
                  Monitor marketplace orders, fulfillment status, escrow protection, and payout settlement.
                </p>
              </div>

              {/* Right Action Controls */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={loadAdminData}
                  disabled={loading}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E2E5] bg-white px-3 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF] transition-colors disabled:opacity-50"
                >
                  <span className={loading ? "animate-spin" : ""}>🔄</span>
                  <span>{loading ? "Refreshing..." : "Refresh"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => exportOrdersToCSV(orders)}
                  disabled={orders.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs disabled:opacity-50"
                >
                  <span>📥</span>
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            {/* 2. TOP 8 KPI CARDS ROW */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {/* TOTAL */}
              <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-3.5 shadow-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">TOTAL</span>
                  <span className="text-xs">📋</span>
                </div>
                <div className="font-mono text-xl font-extrabold text-[#0B1C30]">{totalOrdersKpi}</div>
                <span className="block font-body text-[10px] text-[#5D5E61] truncate">All Marketplace</span>
              </div>

              {/* ACTIVE */}
              <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-3.5 shadow-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">ACTIVE</span>
                  <span className="text-xs">🔄</span>
                </div>
                <div className="font-mono text-xl font-extrabold text-[#00453D]">{activeOrdersKpi}</div>
                <span className="block font-body text-[10px] text-[#5D5E61] truncate">Fulfillment cycle</span>
              </div>

              {/* DISPATCH */}
              <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-3.5 shadow-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">DISPATCH</span>
                  <span className="text-xs">📦</span>
                </div>
                <div className="font-mono text-xl font-extrabold text-[#0B1C30]">{dispatchKpi}</div>
                <span className="block font-body text-[10px] text-[#5D5E61] truncate">Awaiting packing</span>
              </div>

              {/* TRANSIT */}
              <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-3.5 shadow-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">TRANSIT</span>
                  <span className="text-xs">🚚</span>
                </div>
                <div className="font-mono text-xl font-extrabold text-[#0B1C30]">{transitKpi}</div>
                <span className="block font-body text-[10px] text-[#5D5E61] truncate">Carrier locked</span>
              </div>

              {/* DELIVERED */}
              <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-3.5 shadow-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">DELIVERED</span>
                  <span className="text-xs">📍</span>
                </div>
                <div className="font-mono text-xl font-extrabold text-[#0B1C30]">{deliveredKpi}</div>
                <span className="block font-body text-[10px] text-[#5D5E61] truncate">Inspection win.</span>
              </div>

              {/* DISPUTED */}
              <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-3.5 shadow-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">DISPUTED</span>
                  <span className="text-xs">🚩</span>
                </div>
                <div className="font-mono text-xl font-extrabold text-[#BA1A1A]">{disputedKpi}</div>
                <span className="block font-body text-[10px] text-[#BA1A1A] font-semibold truncate">Escrow frozen</span>
              </div>

              {/* SETTLED */}
              <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-3.5 shadow-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">SETTLED</span>
                  <span className="text-xs">🛡️</span>
                </div>
                <div className="font-mono text-xl font-extrabold text-[#0B1C30]">{settledKpi}</div>
                <span className="block font-body text-[10px] text-[#5D5E61] truncate">Payout released</span>
              </div>

              {/* GMV VALUE */}
              <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-3.5 shadow-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">GMV VALUE</span>
                  <span className="text-xs">🏛️</span>
                </div>
                <div className="font-mono text-base font-extrabold text-[#0B1C30] tracking-tight truncate">
                  {formatCurrency(totalGmvValue)}
                </div>
                <span className="block font-body text-[10px] text-[#5D5E61] truncate">Protected Escrow</span>
              </div>
            </div>

            {/* 3. ORDER STATUS OVERVIEW & ESCROW PIPELINE CARD */}
            <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E2E2E5] pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EBF7F5] text-[#00453D]">
                    <PackageIcon width={20} height={20} />
                  </div>
                  <div>
                    <h2 className="font-heading text-base font-bold text-[#0B1C30]">
                      Order Status Overview &amp; Escrow Pipeline
                    </h2>
                    <span className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider">
                      REAL-TIME FULFILLMENT DISTRIBUTION ACROSS {totalOrdersKpi} RECORDED ORDERS
                    </span>
                  </div>
                </div>

                {disputedKpi > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF2F2] border border-[#F8B4B4] px-3 py-1 font-mono text-[10px] font-bold text-[#BA1A1A] uppercase tracking-wider self-start sm:self-auto">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#BA1A1A]"></span>
                    Escrow Custody Status: {disputedKpi} Flagged for Review
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-3 py-1 font-mono text-[10px] font-bold text-[#00453D] uppercase tracking-wider self-start sm:self-auto">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#00453D]"></span>
                    Escrow Custody Healthy
                  </span>
                )}
              </div>

              {/* Multi-Segment Color Distribution Bar */}
              <div className="h-3 w-full rounded-full bg-[#E2E8F0] overflow-hidden flex">
                {Number(confirmedPct) > 0 && (
                  <div className="bg-[#6366F1] h-full" style={{ width: `${confirmedPct}%` }} title={`CONFIRMED: ${confirmedPct}%`}></div>
                )}
                {Number(transitPct) > 0 && (
                  <div className="bg-[#00453D] h-full" style={{ width: `${transitPct}%` }} title={`IN TRANSIT: ${transitPct}%`}></div>
                )}
                {Number(deliveredPct) > 0 && (
                  <div className="bg-[#0D9488] h-full" style={{ width: `${deliveredPct}%` }} title={`DELIVERED: ${deliveredPct}%`}></div>
                )}
                {Number(completedPct) > 0 && (
                  <div className="bg-[#005F54] h-full" style={{ width: `${completedPct}%` }} title={`COMPLETED: ${completedPct}%`}></div>
                )}
                {Number(disputedPct) > 0 && (
                  <div className="bg-[#BA1A1A] h-full" style={{ width: `${disputedPct}%` }} title={`DISPUTED: ${disputedPct}%`}></div>
                )}
                {Number(cancelledPct) > 0 && (
                  <div className="bg-[#94A3B8] h-full" style={{ width: `${cancelledPct}%` }} title={`CANCELLED: ${cancelledPct}%`}></div>
                )}
                {totalCount === 0 && (
                  <div className="bg-[#CBD5E1] h-full w-full" title="No orders recorded"></div>
                )}
              </div>

              {/* Legend Row */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-center font-body text-xs">
                <div className="rounded-lg bg-[#F8F9FF] p-2.5 border border-[#E2E2E5]">
                  <div className="flex items-center justify-center gap-1.5 font-mono text-[10px] font-bold text-[#6F7976]">
                    <span className="h-2 w-2 rounded-full bg-[#6366F1]"></span>
                    <span>CONFIRMED</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#0B1C30] block mt-0.5">
                    {dispatchKpi} ({confirmedPct}%)
                  </span>
                </div>

                <div className="rounded-lg bg-[#F8F9FF] p-2.5 border border-[#E2E2E5]">
                  <div className="flex items-center justify-center gap-1.5 font-mono text-[10px] font-bold text-[#6F7976]">
                    <span className="h-2 w-2 rounded-full bg-[#00453D]"></span>
                    <span>IN TRANSIT</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#0B1C30] block mt-0.5">
                    {transitKpi} ({transitPct}%)
                  </span>
                </div>

                <div className="rounded-lg bg-[#F8F9FF] p-2.5 border border-[#E2E2E5]">
                  <div className="flex items-center justify-center gap-1.5 font-mono text-[10px] font-bold text-[#0D9488]">
                    <span className="h-2 w-2 rounded-full bg-[#0D9488]"></span>
                    <span>DELIVERED</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#0B1C30] block mt-0.5">
                    {deliveredKpi} ({deliveredPct}%)
                  </span>
                </div>

                <div className="rounded-lg bg-[#F8F9FF] p-2.5 border border-[#E2E2E5]">
                  <div className="flex items-center justify-center gap-1.5 font-mono text-[10px] font-bold text-[#005F54]">
                    <span className="h-2 w-2 rounded-full bg-[#005F54]"></span>
                    <span>COMPLETED</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#0B1C30] block mt-0.5">
                    {settledKpi} ({completedPct}%)
                  </span>
                </div>

                <div className="rounded-lg bg-[#F8F9FF] p-2.5 border border-[#E2E2E5]">
                  <div className="flex items-center justify-center gap-1.5 font-mono text-[10px] font-bold text-[#BA1A1A]">
                    <span className="h-2 w-2 rounded-full bg-[#BA1A1A]"></span>
                    <span>DISPUTED</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#BA1A1A] block mt-0.5">
                    {disputedKpi} ({disputedPct}%)
                  </span>
                </div>

                <div className="rounded-lg bg-[#F8F9FF] p-2.5 border border-[#E2E2E5]">
                  <div className="flex items-center justify-center gap-1.5 font-mono text-[10px] font-bold text-[#6F7976]">
                    <span className="h-2 w-2 rounded-full bg-[#94A3B8]"></span>
                    <span>CANCELLED</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#0B1C30] block mt-0.5">
                    {cancelledKpi} ({cancelledPct}%)
                  </span>
                </div>
              </div>
            </div>

            {/* 4. SEARCH & FILTER BAR */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-[#E2E2E5] shadow-xs">
              <div className="relative flex-1 max-w-md">
                <SearchIcon width={15} height={15} className="absolute left-3.5 top-3 text-[#6F7976]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by order ID, auction, buyer, seller..."
                  className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] pl-9 pr-3 py-2 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] px-3 py-2 font-body text-xs font-semibold text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
                >
                  <option value="ALL">Status: All Statuses</option>
                  <option value="CONFIRMED">Status: CONFIRMED</option>
                  <option value="SHIPPED">Status: SHIPPED</option>
                  <option value="DELIVERED">Status: DELIVERED</option>
                  <option value="COMPLETED">Status: COMPLETED</option>
                  <option value="DISPUTED">Status: DISPUTED</option>
                  <option value="CANCELLED">Status: CANCELLED</option>
                </select>

                <select
                  value={escrowFilter}
                  onChange={(e) => setEscrowFilter(e.target.value)}
                  className="rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] px-3 py-2 font-body text-xs font-semibold text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
                >
                  <option value="ALL">Escrow: All States</option>
                  <option value="PROTECTED">Escrow: PROTECTED</option>
                  <option value="HELD">Escrow: HELD</option>
                  <option value="FROZEN">Escrow: FROZEN</option>
                  <option value="SETTLED">Escrow: SETTLED</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] px-3 py-2 font-body text-xs font-semibold text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
                >
                  <option value="NEWEST">Sort: Newest First ⇅</option>
                  <option value="OLDEST">Sort: Oldest First ⇅</option>
                  <option value="HIGHEST">Sort: Highest Amount ⇅</option>
                </select>

                {(searchQuery || statusFilter !== "ALL" || escrowFilter !== "ALL") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setStatusFilter("ALL");
                      setEscrowFilter("ALL");
                    }}
                    className="rounded-lg bg-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#CBD5E1]"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            </div>

            {/* 5. ORDERS TABLE */}
            <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left font-body text-xs text-[#3F4946]">
                  <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono text-[10px] border-b border-[#E2E2E5]">
                    <tr>
                      <th className="px-4 py-3.5">ORDER ID</th>
                      <th className="px-4 py-3.5">AUCTION</th>
                      <th className="px-4 py-3.5">BUYER</th>
                      <th className="px-4 py-3.5">SELLER</th>
                      <th className="px-4 py-3.5">AMOUNT</th>
                      <th className="px-4 py-3.5">ORDER STATUS</th>
                      <th className="px-4 py-3.5">ESCROW STATUS</th>
                      <th className="px-4 py-3.5 text-right">CREATED</th>
                      <th className="px-4 py-3.5 text-right">ACTION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E2E5]">
                    {loading && orders.length === 0 && (
                      <tr>
                        <td colSpan="9" className="px-4 py-12 text-center text-[#6F7976] font-body">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#00453D] border-t-transparent"></span>
                            <span className="font-semibold text-xs text-[#0B1C30]">Loading orders from backend API...</span>
                          </div>
                        </td>
                      </tr>
                    )}

                    {!loading && orders.length === 0 && (
                      <tr>
                        <td colSpan="9" className="px-4 py-12 text-center text-[#6F7976] font-body space-y-2">
                          <PackageIcon width={28} height={28} className="mx-auto text-[#6F7976]" />
                          <p className="font-bold text-sm text-[#0B1C30]">No orders found in the database.</p>
                          <p className="text-xs text-[#5D5E61]">Orders created through marketplace auction matches will appear here automatically.</p>
                        </td>
                      </tr>
                    )}

                    {paginatedOrders.map((o) => {
                      const orderIdDisp = o.order_id || o.id || "—";
                      const formattedId = orderIdDisp.startsWith("#") ? orderIdDisp : `#${orderIdDisp}`;
                      const statusUpper = (o.status || "CONFIRMED").toUpperCase();
                      const isDisputed = o.is_disputed || statusUpper === "DISPUTED";

                      const matchedAuction = auctions.find((a) => (a.id || a.auction_id) === o.auction_id);
                      const auctionTitle = matchedAuction?.title || (o.auction_id ? `Auction #${shortId(o.auction_id, 8)}` : "Marketplace Order");
                      const auctionImg = matchedAuction?.image_url || o.image_url;

                      const matchedBuyer = users.find((u) => (u.id || u.user_id) === o.buyer_id);
                      const buyerDisplay = matchedBuyer ? formatUserDisplay(matchedBuyer) : (o.buyer_id ? `ID: ${shortId(o.buyer_id, 8)}` : "—");

                      const matchedSeller = users.find((u) => (u.id || u.user_id) === o.seller_id);
                      const sellerDisplay = matchedSeller ? formatUserDisplay(matchedSeller) : (o.seller_id ? `ID: ${shortId(o.seller_id, 8)}` : "—");

                      const derivedEscrowStatus =
                        statusUpper === "COMPLETED"
                          ? "SETTLED"
                          : statusUpper === "CANCELLED"
                          ? "REFUNDED"
                          : statusUpper === "SHIPPED"
                          ? "PROTECTED"
                          : statusUpper === "CONFIRMED"
                          ? "HELD"
                          : statusUpper === "DISPUTED"
                          ? "FROZEN"
                          : "HELD";
                      const escrowBadgeText = o.escrow_status || derivedEscrowStatus;

                      return (
                        <tr key={o.id || o.order_id} className={`hover:bg-[#F0F5FA] transition-colors ${isDisputed ? "bg-rose-50/50" : ""}`}>
                          {/* Order ID */}
                          <td className="px-4 py-4 font-mono font-bold text-xs">
                            <button
                              type="button"
                              onClick={() => handleOpenOrderDrawer(o)}
                              className={`${isDisputed ? "text-[#BA1A1A]" : "text-[#00453D] hover:underline"}`}
                            >
                              {formattedId}
                            </button>
                          </td>

                          {/* Auction */}
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-3">
                              <AdminThumbnail src={auctionImg} title={auctionTitle} />
                              <div>
                                <button
                                  type="button"
                                  onClick={() => handleOpenOrderDrawer(o)}
                                  className="font-bold text-[#0B1C30] hover:text-[#00453D] text-left block text-xs"
                                >
                                  {auctionTitle}
                                </button>
                                <span className={`font-mono text-[10px] block ${isDisputed ? "text-[#BA1A1A] font-bold" : "text-[#6F7976]"}`}>
                                  {o.match_id ? `Match #${shortId(o.match_id, 8)}` : `Auction #${shortId(o.auction_id, 8)}`}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Buyer */}
                          <td className="px-4 py-4">
                            <div className="font-bold text-[#0B1C30] text-xs">{buyerDisplay}</div>
                          </td>

                          {/* Seller */}
                          <td className="px-4 py-4">
                            <div className="font-bold text-[#0B1C30] text-xs">{sellerDisplay}</div>
                          </td>

                          {/* Amount */}
                          <td className={`px-4 py-4 font-mono font-extrabold text-xs ${isDisputed ? "text-[#BA1A1A]" : "text-[#0B1C30]"}`}>
                            {formatCurrency(o.amount || 0)}
                          </td>

                          {/* Order Status Badge */}
                          <td className="px-4 py-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase tracking-wider ${
                                statusUpper === "CONFIRMED"
                                  ? "bg-[#EFF4FF] text-[#00453D] border border-[#BEC9C5]"
                                  : statusUpper === "SHIPPED"
                                  ? "bg-[#DCE9FF] text-[#00453D] border border-[#00453D]"
                                  : statusUpper === "DELIVERED"
                                  ? "bg-[#0D9488] text-white"
                                  : statusUpper === "COMPLETED"
                                  ? "bg-[#00453D] text-white"
                                  : statusUpper === "DISPUTED"
                                  ? "bg-[#FDF2F2] text-[#BA1A1A] border border-[#F8B4B4]"
                                  : statusUpper === "CANCELLED"
                                  ? "bg-[#F8F9FF] text-[#94A3B8] border border-[#CBD5E1]"
                                  : "bg-[#F8F9FF] text-[#6F7976]"
                              }`}
                            >
                              {statusUpper}
                            </span>
                          </td>

                          {/* Escrow Status Badge */}
                          <td className="px-4 py-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider ${
                                escrowBadgeText === "PROTECTED" || escrowBadgeText === "SETTLED"
                                  ? "bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]"
                                  : escrowBadgeText === "FROZEN"
                                  ? "bg-[#FDF2F2] text-[#BA1A1A] border border-[#F8B4B4]"
                                  : "bg-[#F0F5FA] text-[#005F54] border border-[#E2E8F0]"
                              }`}
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-current"></span>
                              {escrowBadgeText}
                            </span>
                          </td>

                          {/* Created */}
                          <td className="px-4 py-4 text-right font-body text-xs text-[#5D5E61]">
                            {formatDate(o.created_at)}
                          </td>

                          {/* Action */}
                          <td className="px-4 py-4 text-right font-body text-xs">
                            <button
                              type="button"
                              onClick={() => handleOpenOrderDrawer(o)}
                              className="font-mono text-xs font-bold text-[#00453D] hover:underline"
                            >
                              INSPECT →
                            </button>
                          </td>
                        </tr>
                      );
                    })}

                    {orders.length > 0 && paginatedOrders.length === 0 && (
                      <tr>
                        <td colSpan="9" className="px-4 py-12 text-center text-[#6F7976] font-body space-y-2">
                          <p className="font-bold text-sm text-[#0B1C30]">No orders match your current filters.</p>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery("");
                              setStatusFilter("ALL");
                              setEscrowFilter("ALL");
                            }}
                            className="text-xs font-semibold text-[#00453D] hover:underline"
                          >
                            Clear filters
                          </button>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* 6. PAGINATION FOOTER */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border-t border-[#E2E2E5] bg-[#FFFFFF] font-body text-xs">
                <div className="text-[#6F7976]">
                  Showing{" "}
                  <strong className="text-[#0B1C30]">
                    {orders.length === 0 ? 0 : Math.min(1, sortedOrders.length)}–{Math.min(rowsPerPage, sortedOrders.length)}
                  </strong>{" "}
                  of <strong className="text-[#0B1C30]">{totalRecords}</strong> orders
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5 text-[#6F7976]">
                    <span>Rows per page:</span>
                    <select
                      value={rowsPerPage}
                      onChange={(e) => {
                        setRowsPerPage(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="rounded border border-[#E2E2E5] bg-[#F0F5FA] px-2 py-1 font-mono text-xs text-[#0B1C30]"
                    >
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1 font-mono text-xs">
                    <button
                      type="button"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded border border-[#E2E2E5] text-[#5D5E61] hover:bg-[#F8F9FF] disabled:opacity-40"
                    >
                      ‹
                    </button>
                    <span className="px-3 py-1 font-bold text-[#0B1C30]">
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="px-2.5 py-1 rounded border border-[#E2E2E5] text-[#5D5E61] hover:bg-[#F8F9FF] disabled:opacity-40"
                    >
                      ›
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PAGE VIEW 3: ADMIN AUCTIONS PAGE (activeTab === "auctions") */}
        {/* ========================================================================= */}
        {activeTab === "auctions" && (
          <AdminAuctionsView
            auctions={auctions}
            loading={loading}
            error={error}
            onRefresh={loadAdminData}
            onNavigateOrder={(orderId) => {
              handleTabChange("orders");
            }}
            onNavigateEscrow={(escrowId) => {
              handleTabChange("escrow");
            }}
            onNavigateSeller={(seller) => {
              handleTabChange("users");
            }}
          />
        )}

        {/* ========================================================================= */}
        {/* PAGE VIEW 4: ADMIN USERS PAGE (activeTab === "users") */}
        {/* ========================================================================= */}
        {activeTab === "users" && (
          <AdminUsersView
            users={users}
            onRefresh={loadAdminData}
            onSelectOrderForDrawer={(orderObj) => {
              handleOpenOrderDrawer(orderObj);
            }}
          />
        )}

        {/* ========================================================================= */}
        {/* PAGE VIEW 5: ADMIN ESCROW PAGE (activeTab === "escrow") */}
        {/* ========================================================================= */}
        {activeTab === "escrow" && (
          <AdminEscrowView
            onRefresh={loadAdminData}
            onNavigateOrder={(auctionId) => {
              handleTabChange("orders");
            }}
            onSelectOrderForDrawer={(orderObj) => {
              handleOpenOrderDrawer(orderObj);
            }}
          />
        )}

        {/* ========================================================================= */}
        {/* PAGE VIEW 6: ADMIN WALLET & TRANSACTIONS PAGE (activeTab === "wallet" || activeTab === "transactions") */}
        {/* ========================================================================= */}
        {(activeTab === "wallet" || activeTab === "transactions") && (
          <AdminWalletView
            walletData={walletData}
            transactions={transactions}
            loading={loading}
            error={error}
            onRefresh={loadAdminData}
            onSelectOrderForDrawer={(orderObj) => {
              handleOpenOrderDrawer(orderObj);
            }}
          />
        )}

        {/* ========================================================================= */}
        {/* PAGE VIEW 7: ADMIN DISPUTES PAGE (activeTab === "disputes") */}
        {/* ========================================================================= */}
        {activeTab === "disputes" && (
          <AdminDisputesView
            orders={orders}
            onRefresh={loadAdminData}
            onSelectOrderForDrawer={(orderObj) => {
              handleOpenOrderDrawer(orderObj);
            }}
          />
        )}

        {/* ========================================================================= */}
        {/* PAGE VIEW 8: ADMIN ROLES PAGE (activeTab === "roles") */}
        {/* ========================================================================= */}
        {activeTab === "roles" && (
          <AdminRolesView
            users={users}
            onRefresh={loadAdminData}
          />
        )}

        {/* ========================================================================= */}
        {/* PAGE VIEW 9: ADMIN PERMISSIONS PAGE (activeTab === "permissions") */}
        {/* ========================================================================= */}
        {activeTab === "permissions" && (
          <AdminPermissionsView
            onRefresh={loadAdminData}
            onNavigateRoles={() => handleTabChange("roles")}
          />
        )}

        {/* ORDER DETAIL RIGHT-SIDE DRAWER */}
        <AdminOrderDetailDrawer
          order={selectedOrderForDrawer}
          isOpen={Boolean(selectedOrderForDrawer)}
          onClose={handleCloseOrderDrawer}
          users={users}
          auctions={auctions}
          onNavigateDispute={(orderId) => {
            handleCloseOrderDrawer();
            handleTabChange("disputes");
          }}
        />
      </div>
    </AdminLayout>
  );
}
