import React, { useState, useEffect, useCallback } from "react";
import { formatCurrency, formatDate, shortId } from "../../utils/formatters";
import { getAdminEscrows, getAdminEscrowByAuction } from "../../api/admin";
import {
  ShieldCheckIcon,
  SearchIcon,
  LockIcon,
  TrendingUpIcon,
  ClockIcon,
  ExternalLinkIcon,
  PackageIcon,
} from "../ui/icons";

// CSV Export Helper for Admin Escrow
export function exportEscrowsToCSV(escrowList) {
  if (!escrowList || escrowList.length === 0) return;
  const headers = [
    "Escrow ID",
    "Auction ID",
    "Match ID",
    "Bid ID",
    "Buyer ID",
    "Seller ID",
    "Amount",
    "Status",
    "Protection Started",
    "Created Date",
  ];
  const rows = escrowList.map((e) => [
    e.escrow_id || e.id,
    e.auction_id || "",
    e.match_id || "",
    e.bid_id || "",
    e.buyer_id || "",
    e.seller_id || "",
    e.amount || 0,
    e.status || "HELD",
    e.protection_started_at || "",
    e.created_at || "",
  ]);

  const csvContent =
    "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `priceflow_escrows_export_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function AdminEscrowView({
  onRefresh,
  onNavigateOrder,
  onSelectOrderForDrawer,
}) {
  const [escrows, setEscrows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("NEWEST");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Selected Escrow for Detail Inspection
  const [selectedEscrow, setSelectedEscrow] = useState(null);

  // Fetch all escrows
  const fetchEscrows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminEscrows();
      if (Array.isArray(res.data)) {
        setEscrows(res.data);
      } else if (res.data?.escrows && Array.isArray(res.data.escrows)) {
        setEscrows(res.data.escrows);
      } else {
        setEscrows([]);
      }
    } catch (err) {
      console.error("Failed to load escrows:", err);
      setError("Failed to load escrow records from backend API.");
      setEscrows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEscrows();
  }, [fetchEscrows]);

  // Keep selected escrow synced
  useEffect(() => {
    if (escrows.length > 0 && !selectedEscrow) {
      setSelectedEscrow(escrows[0]);
    } else if (selectedEscrow) {
      const found = escrows.find(
        (e) => (e.escrow_id || e.id) === (selectedEscrow.escrow_id || selectedEscrow.id)
      );
      if (found) setSelectedEscrow(found);
    }
  }, [escrows]);

  // Filter Escrows
  const filteredEscrows = escrows.filter((e) => {
    const q = searchQuery.toLowerCase().trim();
    const idStr = (e.escrow_id || e.id || "").toLowerCase();
    const auctionStr = (e.auction_id || "").toLowerCase();
    const matchStr = (e.match_id || "").toLowerCase();
    const buyerStr = (e.buyer_id || "").toLowerCase();
    const sellerStr = (e.seller_id || "").toLowerCase();

    const matchesQuery =
      !q ||
      idStr.includes(q) ||
      auctionStr.includes(q) ||
      matchStr.includes(q) ||
      buyerStr.includes(q) ||
      sellerStr.includes(q);

    const statusUpper = (e.status || "HELD").toUpperCase();
    const matchesStatus = statusFilter === "ALL" || statusUpper === statusFilter;

    return matchesQuery && matchesStatus;
  });

  // Sort Escrows
  const sortedEscrows = [...filteredEscrows].sort((a, b) => {
    if (sortBy === "HIGHEST") return Number(b.amount || 0) - Number(a.amount || 0);
    if (sortBy === "OLDEST") return new Date(a.created_at || 0) - new Date(b.created_at || 0);
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  // Pagination
  const totalRecords = sortedEscrows.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / rowsPerPage) || 1);
  const startIndex = totalRecords === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1;
  const endIndex = Math.min(currentPage * rowsPerPage, totalRecords);
  const paginatedEscrows = sortedEscrows.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  // Ensure current page is valid when totalPages changes
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(Math.max(1, totalPages));
    }
  }, [totalPages, currentPage]);

  // Status badge helper
  const getStatusBadge = (status) => {
    const s = String(status || "HELD").toUpperCase();
    switch (s) {
      case "SETTLED":
        return "bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]";
      case "HELD":
      case "SHIPPED":
        return "bg-[#EFF4FF] text-[#1E40AF] border border-[#BFDBFE]";
      case "DISPUTED":
        return "bg-[#FDF2F2] text-[#BA1A1A] border border-[#F8B4B4]";
      case "REFUND_PENDING":
      case "SETTLEMENT_PENDING":
        return "bg-[#FFF8E6] text-[#B45309] border border-[#FDE68A]";
      case "REFUNDED":
      default:
        return "bg-[#F8F9FF] text-[#6F7976] border border-[#E2E2E5]";
    }
  };

  // KPI Calculations
  const totalEscrowsCount = escrows.length;
  const activeProtectedCount = escrows.filter((e) => {
    const s = (e.status || "").toUpperCase();
    return s === "HELD" || s === "SHIPPED" || s === "DISPUTED" || s === "SETTLEMENT_PENDING";
  }).length;
  const settledCount = escrows.filter((e) => (e.status || "").toUpperCase() === "SETTLED").length;
  const totalLockedAmount = escrows.reduce((sum, e) => sum + Number(e.amount || 0), 0);

  return (
    <div className="space-y-6 font-body text-xs text-[#3F4946]">
      {/* 1. PAGE HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider mb-1">
            <span>FINANCE</span>
            <span>·</span>
            <span className="text-[#00453D]">ESCROW CUSTODY</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-2.5 py-0.5 text-[#00453D]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00453D] animate-pulse"></span>
              LIVE VAULTS
            </span>
          </div>
          <h1 className="font-heading text-2xl font-bold text-[#0B1C30]">Escrow Contracts</h1>
          <p className="font-body text-xs text-[#5D5E61] mt-0.5">
            Monitor custodial escrow vaults, buyer protection windows, and delivery settlement releases.
          </p>
        </div>

        {/* Right Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchEscrows}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E2E5] bg-white px-3 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF] transition-colors disabled:opacity-50"
          >
            <span className={loading ? "animate-spin" : ""}>🔄</span>
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </button>

          <button
            type="button"
            onClick={() => exportEscrowsToCSV(escrows)}
            disabled={escrows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs disabled:opacity-50"
          >
            <span>📥</span>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 rounded-xl border border-[#F8B4B4] bg-[#FDF2F2] text-[#BA1A1A] text-xs font-medium">
          {error}
        </div>
      )}

      {/* 2. TOP KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">TOTAL CONTRACTS</span>
            <LockIcon width={14} height={14} className="text-[#6F7976]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-[#0B1C30]">{totalEscrowsCount}</div>
          <span className="block font-body text-[10px] text-[#5D5E61]">All escrow instances</span>
        </div>

        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#00453D] uppercase">ACTIVE / PROTECTED</span>
            <ShieldCheckIcon width={14} height={14} className="text-[#00453D]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-[#00453D]">{activeProtectedCount}</div>
          <span className="block font-body text-[10px] text-[#005F54] font-medium">Funds currently under protection</span>
        </div>

        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">SETTLED CONTRACTS</span>
            <span className="text-xs">🛡️</span>
          </div>
          <div className="font-mono text-2xl font-extrabold text-[#0B1C30]">{settledCount}</div>
          <span className="block font-body text-[10px] text-[#5D5E61]">Disbursed to sellers</span>
        </div>

        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">TOTAL VOLUME</span>
            <TrendingUpIcon width={14} height={14} className="text-[#00453D]" />
          </div>
          <div className="font-mono text-xl font-extrabold text-[#0B1C30] truncate">
            {formatCurrency(totalLockedAmount)}
          </div>
          <span className="block font-body text-[10px] text-[#5D5E61]">Gross protected value</span>
        </div>
      </div>

      {/* 3. SEARCH & FILTER BAR */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-[#E2E2E5] shadow-xs">
        <div className="relative flex-1 max-w-md">
          <SearchIcon width={15} height={15} className="absolute left-3.5 top-3 text-[#6F7976]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by escrow ID, auction ID, buyer, or seller..."
            className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] pl-9 pr-3 py-2 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] px-3 py-2 font-body text-xs font-semibold text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
          >
            <option value="ALL">Status: All Statuses</option>
            <option value="HELD">Status: HELD</option>
            <option value="SHIPPED">Status: SHIPPED</option>
            <option value="DISPUTED">Status: DISPUTED</option>
            <option value="REFUND_PENDING">Status: REFUND_PENDING</option>
            <option value="REFUNDED">Status: REFUNDED</option>
            <option value="SETTLEMENT_PENDING">Status: SETTLEMENT_PENDING</option>
            <option value="SETTLED">Status: SETTLED</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] px-3 py-2 font-body text-xs font-semibold text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
          >
            <option value="NEWEST">Sort: Newest First ⇅</option>
            <option value="OLDEST">Sort: Oldest First ⇅</option>
            <option value="HIGHEST">Sort: Highest Amount ⇅</option>
          </select>

          {(searchQuery || statusFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("ALL");
                setCurrentPage(1);
              }}
              className="rounded-lg bg-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#CBD5E1]"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* 4. ESCROW TABLE */}
      <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-xs text-[#3F4946]">
            <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono text-[10px] border-b border-[#E2E2E5]">
              <tr>
                <th className="px-4 py-3.5">ESCROW ID</th>
                <th className="px-4 py-3.5">AUCTION ID</th>
                <th className="px-4 py-3.5">BUYER</th>
                <th className="px-4 py-3.5">SELLER</th>
                <th className="px-4 py-3.5 text-right">HELD AMOUNT</th>
                <th className="px-4 py-3.5">STATUS</th>
                <th className="px-4 py-3.5">CREATED</th>
                <th className="px-4 py-3.5 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E2E5]">
              {loading && escrows.length === 0 && (
                <tr>
                  <td colSpan="8" className="px-4 py-12 text-center text-[#6F7976]">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#00453D] border-t-transparent"></span>
                      <span className="font-semibold text-xs text-[#0B1C30]">Loading escrow vaults...</span>
                    </div>
                  </td>
                </tr>
              )}

              {!loading && escrows.length === 0 && (
                <tr>
                  <td colSpan="8" className="px-4 py-12 text-center text-[#6F7976] font-body space-y-1">
                    <LockIcon width={28} height={28} className="mx-auto text-[#6F7976]" />
                    <p className="font-bold text-sm text-[#0B1C30]">No escrow records found</p>
                    <p className="text-xs text-[#5D5E61]">When auction lots conclude and orders generate, escrow vaults appear here.</p>
                  </td>
                </tr>
              )}

              {paginatedEscrows.map((e) => {
                const eid = e.escrow_id || e.id || "—";
                const formattedEid = eid.startsWith("#") ? eid : `#${eid}`;
                const isSelected = selectedEscrow && (selectedEscrow.escrow_id || selectedEscrow.id) === eid;

                return (
                  <tr
                    key={eid}
                    onClick={() => setSelectedEscrow(e)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[#EBF7F5]/80 font-medium border-l-4 border-l-[#00453D]"
                        : "hover:bg-[#F0F5FA]"
                    }`}
                  >
                    <td className="px-4 py-3.5 font-mono font-bold text-xs text-[#00453D]">
                      {formattedEid}
                    </td>

                    <td className="px-4 py-3.5 font-mono text-xs text-[#0B1C30]">
                      {e.auction_id ? `#${shortId(e.auction_id, 8)}` : "—"}
                    </td>

                    <td className="px-4 py-3.5 font-mono text-xs text-[#5D5E61]">
                      {e.buyer_id ? shortId(e.buyer_id, 10) : "—"}
                    </td>

                    <td className="px-4 py-3.5 font-mono text-xs text-[#5D5E61]">
                      {e.seller_id ? shortId(e.seller_id, 10) : "—"}
                    </td>

                    <td className="px-4 py-3.5 text-right font-mono font-extrabold text-xs text-[#0B1C30]">
                      {formatCurrency(e.amount || 0)}
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-[9px] font-bold uppercase tracking-wider ${getStatusBadge(
                          e.status
                        )}`}
                      >
                        {e.status || "HELD"}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 font-body text-xs text-[#5D5E61]">
                      {formatDate(e.created_at)}
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(eClick) => {
                          eClick.stopPropagation();
                          setSelectedEscrow(e);
                        }}
                        className="font-mono text-xs font-bold text-[#00453D] hover:underline"
                      >
                        INSPECT →
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* PAGINATION FOOTER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border-t border-[#E2E2E5] bg-[#FFFFFF] font-body text-xs">
          <div className="text-[#6F7976]">
            Showing{" "}
            <strong className="text-[#0B1C30]">
              {totalRecords === 0 ? 0 : `${startIndex}–${endIndex}`}
            </strong>{" "}
            of <strong className="text-[#0B1C30]">{totalRecords}</strong> escrows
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

      {/* 5. SELECTED ESCROW DETAIL PANEL */}
      {selectedEscrow && (
        <div className="rounded-xl border border-[#00453D]/30 bg-white p-6 shadow-md space-y-5 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E2E5] pb-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="font-heading text-base font-bold text-[#0B1C30]">
                  Escrow Vault #{selectedEscrow.escrow_id || selectedEscrow.id}
                </h3>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase ${getStatusBadge(
                    selectedEscrow.status
                  )}`}
                >
                  {selectedEscrow.status || "HELD"}
                </span>
              </div>
              <span className="font-body text-xs text-[#5D5E61] block mt-0.5">
                Created: {formatDate(selectedEscrow.created_at)}
              </span>
            </div>

            {selectedEscrow.auction_id && (
              <button
                type="button"
                onClick={() => onNavigateOrder && onNavigateOrder(selectedEscrow.auction_id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E2E5] bg-white px-3.5 py-2 text-xs font-bold text-[#0B1C30] hover:bg-[#F8F9FF] transition-colors"
              >
                <span>View Auction / Order →</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-lg bg-[#F8F9FF] p-3.5 border border-[#E2E2E5] space-y-1">
              <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase block">
                HELD AMOUNT
              </span>
              <div className="font-mono text-xl font-extrabold text-[#0B1C30]">
                {formatCurrency(selectedEscrow.amount || 0)}
              </div>
              <span className="font-body text-[10px] text-[#005F54]">In custodial guarantee</span>
            </div>

            <div className="rounded-lg bg-[#F8F9FF] p-3.5 border border-[#E2E2E5] space-y-1">
              <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase block">
                BUYER IDENTIFIER
              </span>
              <div className="font-mono text-sm font-bold text-[#0B1C30] truncate">
                {selectedEscrow.buyer_id || "—"}
              </div>
              <span className="font-body text-[10px] text-[#5D5E61]">Fund depositor</span>
            </div>

            <div className="rounded-lg bg-[#F8F9FF] p-3.5 border border-[#E2E2E5] space-y-1">
              <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase block">
                SELLER IDENTIFIER
              </span>
              <div className="font-mono text-sm font-bold text-[#0B1C30] truncate">
                {selectedEscrow.seller_id || "—"}
              </div>
              <span className="font-body text-[10px] text-[#5D5E61]">Settlement beneficiary</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
