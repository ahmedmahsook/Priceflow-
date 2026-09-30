import React, { useState, useEffect } from "react";
import { formatCurrency, formatDate, shortId } from "../../utils/formatters";
import AdminTransactionDetailDrawer from "./AdminTransactionDetailDrawer";
import {
  ShieldCheckIcon,
  SearchIcon,
  TrendingUpIcon,
  LockIcon,
  ClockIcon,
  ExternalLinkIcon,
} from "../ui/icons";

// CSV Export Helper for Admin Transactions
export function exportTransactionsToCSV(txList) {
  if (!txList || txList.length === 0) return;
  const headers = ["Transaction ID", "User ID", "Type", "Amount", "Reference", "Created Date"];
  const rows = txList.map((t) => [
    t.id || t.transaction_id,
    `"${(t.user_id || "").replace(/"/g, '""')}"`,
    t.type || "PAYOUT",
    t.amount || 0,
    `"${(t.reference || t.reference_id || "").replace(/"/g, '""')}"`,
    t.created_at || "",
  ]);

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `priceflow_platform_transactions_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function AdminWalletView({
  walletData,
  transactions = [],
  loading = false,
  error = null,
  onRefresh,
  onSelectOrderForDrawer,
}) {
  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("NEWEST");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Drawer state for selected transaction
  const [selectedTransaction, setSelectedTransaction] = useState(null);

  // Platform wallet amounts (already converted to rupees by backend)
  const availableBalance = Number(walletData?.available_balance || 0);
  const heldBalance = Number(walletData?.held_balance || 0);
  const totalPlatformBalance = availableBalance + heldBalance;

  // Real transactions list
  const txList = Array.isArray(transactions) ? transactions : [];

  // Filter Transactions
  const filteredTx = txList.filter((t) => {
    const q = searchQuery.toLowerCase().trim();
    const idStr = (t.id || t.transaction_id || "").toLowerCase();
    const refStr = (t.reference || t.reference_id || "").toLowerCase();
    const userStr = (t.user_id || "").toLowerCase();

    const matchesQuery = !q || idStr.includes(q) || refStr.includes(q) || userStr.includes(q);
    const matchesType = typeFilter === "ALL" || (t.type || "").toUpperCase() === typeFilter;

    return matchesQuery && matchesType;
  });

  // Sort Transactions
  const sortedTx = [...filteredTx].sort((a, b) => {
    if (sortBy === "HIGHEST") return Number(b.amount || 0) - Number(a.amount || 0);
    if (sortBy === "OLDEST") return new Date(a.created_at || 0) - new Date(b.created_at || 0);
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  // Pagination
  const totalRecords = sortedTx.length;
  const totalPages = Math.ceil(totalRecords / rowsPerPage) || 1;
  const startIndex = totalRecords === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1;
  const endIndex = Math.min(currentPage * rowsPerPage, totalRecords);
  const paginatedTx = sortedTx.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  // Keep current page within bounds after filtering
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // Type badge styling helper
  const getTypeBadge = (type) => {
    switch (type) {
      case "PLATFORM_FEE":
        return "bg-[#EFF4FF] text-[#1E40AF] border border-[#BFDBFE]";
      case "SELLER_PAYOUT":
        return "bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]";
      case "WALLET_RECHARGE":
        return "bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]";
      case "BID_HOLD":
      case "ESCROW_DEDUCT":
        return "bg-[#FFF8E6] text-[#B45309] border border-[#FDE68A]";
      case "HOLD_RELEASE":
        return "bg-[#F0F5FA] text-[#005F54] border border-[#CBD5E1]";
      case "REFUND":
        return "bg-[#FDF2F2] text-[#BA1A1A] border border-[#F8B4B4]";
      default:
        return "bg-[#F8F9FF] text-[#6F7976] border border-[#E2E2E5]";
    }
  };

  return (
    <div className="space-y-6 font-body text-xs text-[#3F4946]">
      {/* 1. PAGE HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider mb-1">
            <span>FINANCE</span>
            <span>·</span>
            <span className="text-[#00453D]">PLATFORM WALLET &amp; TRANSACTIONS</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-2.5 py-0.5 text-[#00453D]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00453D] animate-pulse"></span>
              TREASURY LEDGER
            </span>
          </div>
          <h1 className="font-heading text-2xl font-bold text-[#0B1C30]">Platform Wallet &amp; Ledger</h1>
          <p className="font-body text-xs text-[#5D5E61] mt-0.5">
            Monitor real-time platform treasury balances, fee collections, seller disbursements, and ledger transactions.
          </p>
        </div>

        {/* Right Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E2E5] bg-white px-3 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF] transition-colors disabled:opacity-50"
          >
            <span className={loading ? "animate-spin" : ""}>🔄</span>
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </button>

          <button
            type="button"
            onClick={() => exportTransactionsToCSV(txList)}
            disabled={txList.length === 0}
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

      {/* 2. PLATFORM WALLET METRICS ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* TOTAL TREASURY */}
        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-5 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">TOTAL PLATFORM FUNDS</span>
            <ShieldCheckIcon width={16} height={16} className="text-[#00453D]" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-extrabold text-[#0B1C30]">
            {formatCurrency(totalPlatformBalance)}
          </div>
          <span className="block font-body text-[10px] text-[#5D5E61]">Total Stored Platform Balance</span>
        </div>

        {/* AVAILABLE BALANCE */}
        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-5 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">AVAILABLE LIQUIDITY</span>
            <TrendingUpIcon width={16} height={16} className="text-[#00453D]" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-extrabold text-[#00453D]">
            {formatCurrency(availableBalance)}
          </div>
          <span className="block font-body text-[10px] text-[#005F54] font-semibold">Available for operations</span>
        </div>

        {/* HELD ESCROW BALANCE */}
        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-5 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">HELD ESCROW CUSTODY</span>
            <LockIcon width={16} height={16} className="text-[#BA1A1A]" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-extrabold text-[#0B1C30]">
            {formatCurrency(heldBalance)}
          </div>
          <span className="block font-body text-[10px] text-[#5D5E61]">Locked in active fulfillment</span>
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
            placeholder="Search by transaction ID, reference, or user ID..."
            className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] pl-9 pr-3 py-2 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] px-3 py-2 font-body text-xs font-semibold text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
          >
            <option value="ALL">Type: All Types</option>
            <option value="PLATFORM_FEE">PLATFORM_FEE</option>
            <option value="SELLER_PAYOUT">SELLER_PAYOUT</option>
            <option value="WALLET_RECHARGE">WALLET_RECHARGE</option>
            <option value="BID_HOLD">BID_HOLD</option>
            <option value="HOLD_RELEASE">HOLD_RELEASE</option>
            <option value="ESCROW_DEDUCT">ESCROW_DEDUCT</option>
            <option value="REFUND">REFUND</option>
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

          {(searchQuery || typeFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setTypeFilter("ALL");
                setCurrentPage(1);
              }}
              className="rounded-lg bg-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#CBD5E1]"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* 4. TRANSACTIONS TABLE */}
      <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-xs text-[#3F4946]">
            <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono text-[10px] border-b border-[#E2E2E5]">
              <tr>
                <th className="px-4 py-3.5">TRANSACTION ID</th>
                <th className="px-4 py-3.5">USER / ENTITY</th>
                <th className="px-4 py-3.5">TYPE</th>
                <th className="px-4 py-3.5 text-right">AMOUNT</th>
                <th className="px-4 py-3.5">REFERENCE</th>
                <th className="px-4 py-3.5 text-right">TIMESTAMP</th>
                <th className="px-4 py-3.5 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E2E5]">
              {loading && txList.length === 0 && (
                <tr>
                  <td colSpan="7" className="px-4 py-12 text-center text-[#6F7976]">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#00453D] border-t-transparent"></span>
                      <span className="font-semibold text-xs text-[#0B1C30]">Loading platform transactions...</span>
                    </div>
                  </td>
                </tr>
              )}

              {!loading && txList.length === 0 && (
                <tr>
                  <td colSpan="7" className="px-4 py-12 text-center text-[#6F7976] font-body space-y-1">
                    <ShieldCheckIcon width={28} height={28} className="mx-auto text-[#6F7976]" />
                    <p className="font-bold text-sm text-[#0B1C30]">No platform transactions recorded yet.</p>
                    <p className="text-xs text-[#5D5E61]">Recharges, payouts, and fee collections will appear here in real-time.</p>
                  </td>
                </tr>
              )}

              {paginatedTx.map((t) => {
                const txnId = t.id || t.transaction_id || "—";
                const formattedTxnId = txnId.startsWith("TXN-") ? txnId : `TXN-${shortId(txnId, 10)}`;
                const rawAmount = Number(t.amount || 0);

                return (
                  <tr key={t.id || txnId} className="hover:bg-[#F0F5FA] transition-colors">
                    <td className="px-4 py-3.5 font-mono font-bold text-xs text-[#00453D]">
                      <button
                        type="button"
                        onClick={() => setSelectedTransaction(t)}
                        className="hover:underline"
                      >
                        {formattedTxnId}
                      </button>
                    </td>

                    <td className="px-4 py-3.5">
                      <span className="font-mono text-xs text-[#0B1C30] block">
                        {t.user_id ? shortId(t.user_id, 12) : "System Treasury"}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded font-mono text-[9px] font-bold uppercase tracking-wider ${getTypeBadge(
                          t.type
                        )}`}
                      >
                        {t.type}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-right font-mono font-extrabold text-xs text-[#0B1C30]">
                      {formatCurrency(rawAmount)}
                    </td>

                    <td className="px-4 py-3.5 font-mono text-[11px] text-[#5D5E61] max-w-xs truncate">
                      {t.reference || t.reference_id || "—"}
                    </td>

                    <td className="px-4 py-3.5 text-right font-body text-xs text-[#5D5E61]">
                      {formatDate(t.created_at)}
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedTransaction(t)}
                        className="font-mono text-xs font-bold text-[#00453D] hover:underline"
                      >
                        INSPECT →
                      </button>
                    </td>
                  </tr>
                );
              })}

              {txList.length > 0 && paginatedTx.length === 0 && (
                <tr>
                  <td colSpan="7" className="px-4 py-12 text-center text-[#6F7976] font-body space-y-2">
                    <p className="font-bold text-sm text-[#0B1C30]">No transactions match your current filters.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setTypeFilter("ALL");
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

        {/* PAGINATION FOOTER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border-t border-[#E2E2E5] bg-[#FFFFFF] font-body text-xs">
          <div className="text-[#6F7976]">
            Showing{" "}
            <strong className="text-[#0B1C30]">
              {startIndex}–{endIndex}
            </strong>{" "}
            of <strong className="text-[#0B1C30]">{totalRecords}</strong> transactions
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

      {/* TRANSACTION DETAIL DRAWER */}
      <AdminTransactionDetailDrawer
        transaction={selectedTransaction}
        isOpen={Boolean(selectedTransaction)}
        onClose={() => setSelectedTransaction(null)}
        onNavigateEntity={(entity) => {
          setSelectedTransaction(null);
          if (entity === "orders" && onSelectOrderForDrawer) {
            onSelectOrderForDrawer({ id: selectedTransaction?.reference_id || selectedTransaction?.id });
          }
        }}
      />
    </div>
  );
}
