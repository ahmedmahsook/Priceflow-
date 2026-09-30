import React, { useState, useEffect, useCallback } from "react";
import { formatCurrency, formatDate, shortId } from "../../utils/formatters";
import {
  getAdminDisputes,
  getAdminDispute,
  updateAdminDisputeStatus,
  resolveAdminDispute,
} from "../../api/admin";
import {
  ShieldCheckIcon,
  SearchIcon,
  AlertTriangleIcon,
  ExternalLinkIcon,
  ClockIcon,
  LockIcon,
  UserIcon,
  PackageIcon,
} from "../ui/icons";

// CSV Export Helper for Admin Disputes
export function exportDisputesToCSV(disputesList) {
  if (!disputesList || disputesList.length === 0) return;
  const headers = ["Dispute ID", "Order ID", "Auction ID", "Buyer ID", "Seller ID", "Reason", "Status", "Resolution", "Created Date"];
  const rows = disputesList.map((d) => [
    d.dispute_id || d.id,
    d.order_id || "",
    d.auction_id || "",
    d.buyer_id || "",
    d.seller_id || "",
    `"${(d.reason || "").replace(/"/g, '""')}"`,
    d.status || "OPEN",
    `"${(d.resolution || "").replace(/"/g, '""')}"`,
    d.created_at || "",
  ]);

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `priceflow_disputes_export_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function AdminDisputesView({
  orders = [],
  onRefresh,
  onSelectOrderForDrawer,
}) {
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionMsg, setActionMsg] = useState(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("NEWEST");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Selected Dispute for Investigation Panel
  const [selectedDispute, setSelectedDispute] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Modals & Mutation States
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [newStatusValue, setNewStatusValue] = useState("UNDER_REVIEW");
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolveForm, setResolveForm] = useState({
    status: "RESOLVED_REFUND",
    resolution: "",
  });
  const [submittingMutation, setSubmittingMutation] = useState(false);

  // Fetch all disputes
  const fetchDisputes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminDisputes();
      if (Array.isArray(res.data)) {
        setDisputes(res.data);
      } else if (res.data?.disputes && Array.isArray(res.data.disputes)) {
        setDisputes(res.data.disputes);
      } else {
        setDisputes([]);
      }
    } catch (err) {
      console.error("Failed to load disputes:", err);
      setError(err?.response?.data?.error || "Failed to load disputes from backend API.");
      setDisputes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDisputes();
  }, [fetchDisputes]);

  // Load dispute details when selected
  const handleSelectDispute = async (disp) => {
    const did = disp.dispute_id || disp.id;
    setSelectedDispute(disp);
    if (!did) return;

    setLoadingDetail(true);
    try {
      const res = await getAdminDispute(did);
      if (res.data) {
        setSelectedDispute(res.data);
      }
    } catch (err) {
      console.warn("Could not fetch full dispute details:", err);
    } finally {
      setLoadingDetail(false);
    }
  };

  // Sync selected dispute if list updates
  useEffect(() => {
    if (disputes.length > 0 && !selectedDispute) {
      handleSelectDispute(disputes[0]);
    } else if (selectedDispute) {
      const found = disputes.find((d) => (d.dispute_id || d.id) === (selectedDispute.dispute_id || selectedDispute.id));
      if (found) {
        setSelectedDispute((prev) => ({ ...prev, ...found }));
      }
    }
  }, [disputes]);

  // Handle Update Status
  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    const did = selectedDispute?.dispute_id || selectedDispute?.id;
    if (!did || !newStatusValue) return;

    setSubmittingMutation(true);
    setActionMsg(null);
    try {
      const res = await updateAdminDisputeStatus(did, newStatusValue);
      setActionMsg({ type: "success", text: `Dispute status updated to ${newStatusValue}.` });
      setShowStatusModal(false);
      if (res.data) setSelectedDispute(res.data);
      fetchDisputes();
      if (onRefresh) onRefresh();
    } catch (err) {
      setActionMsg({ type: "error", text: err?.response?.data?.error || "Failed to update dispute status." });
    } finally {
      setSubmittingMutation(false);
    }
  };

  // Handle Resolve Dispute
  const handleResolveDispute = async (e) => {
    e.preventDefault();
    const did = selectedDispute?.dispute_id || selectedDispute?.id;
    if (!did || !resolveForm.status || !resolveForm.resolution) return;

    setSubmittingMutation(true);
    setActionMsg(null);
    try {
      const res = await resolveAdminDispute(did, {
        status: resolveForm.status,
        resolution: resolveForm.resolution,
      });
      setActionMsg({ type: "success", text: `Dispute marked ${resolveForm.status} successfully.` });
      setShowResolveModal(false);
      setResolveForm({ status: "RESOLVED_REFUND", resolution: "" });
      if (res.data) setSelectedDispute(res.data);
      fetchDisputes();
      if (onRefresh) onRefresh();
    } catch (err) {
      setActionMsg({ type: "error", text: err?.response?.data?.error || "Failed to resolve dispute." });
    } finally {
      setSubmittingMutation(false);
    }
  };

  // Filter Disputes
  const filteredDisputes = disputes.filter((d) => {
    const q = searchQuery.toLowerCase().trim();
    const idStr = (d.dispute_id || d.id || "").toLowerCase();
    const orderStr = (d.order_id || "").toLowerCase();
    const auctionStr = (d.auction_id || "").toLowerCase();
    const reasonStr = (d.reason || "").toLowerCase();
    const descStr = (d.description || "").toLowerCase();
    const buyerStr = (d.buyer_id || "").toLowerCase();
    const sellerStr = (d.seller_id || "").toLowerCase();

    const matchesQuery =
      !q ||
      idStr.includes(q) ||
      orderStr.includes(q) ||
      auctionStr.includes(q) ||
      reasonStr.includes(q) ||
      descStr.includes(q) ||
      buyerStr.includes(q) ||
      sellerStr.includes(q);

    const statusUpper = (d.status || "OPEN").toUpperCase();
    const matchesStatus = statusFilter === "ALL" || statusUpper === statusFilter;

    return matchesQuery && matchesStatus;
  });

  // Sort Disputes
  const sortedDisputes = [...filteredDisputes].sort((a, b) => {
    if (sortBy === "OLDEST") return new Date(a.created_at || 0) - new Date(b.created_at || 0);
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  // Pagination
  const totalRecords = sortedDisputes.length;
  const totalPages = Math.ceil(totalRecords / rowsPerPage) || 1;
  const startIndex = totalRecords === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1;
  const endIndex = Math.min(currentPage * rowsPerPage, totalRecords);
  const paginatedDisputes = sortedDisputes.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  // Keep current page within bounds after filtering
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // Status badge styling
  const getStatusBadge = (status) => {
    const s = String(status || "OPEN").toUpperCase();
    switch (s) {
      case "OPEN":
        return "bg-[#FDF2F2] text-[#BA1A1A] border border-[#F8B4B4]";
      case "UNDER_REVIEW":
        return "bg-[#FFF8E6] text-[#B45309] border border-[#FDE68A]";
      case "RESOLVED":
      case "RESOLVED_REFUND":
      case "RESOLVED_SELLER":
        return "bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]";
      case "REFUNDED":
        return "bg-[#EFF4FF] text-[#1E40AF] border border-[#BFDBFE]";
      case "REJECTED":
      case "CANCELLED":
        return "bg-[#F8F9FF] text-[#6F7976] border border-[#E2E2E5]";
      default:
        return "bg-[#F8F9FF] text-[#6F7976] border border-[#E2E2E5]";
    }
  };

  // KPI calculations
  const totalDisputesKpi = disputes.length;
  const openDisputesKpi = disputes.filter((d) => (d.status || "").toUpperCase() === "OPEN").length;
  const reviewDisputesKpi = disputes.filter((d) => (d.status || "").toUpperCase() === "UNDER_REVIEW").length;
  const resolvedDisputesKpi = disputes.filter((d) => {
    const s = (d.status || "").toUpperCase();
    return s === "RESOLVED" || s === "REFUNDED" || s === "RESOLVED_REFUND" || s === "RESOLVED_SELLER";
  }).length;

  return (
    <div className="space-y-6 font-body text-xs text-[#3F4946]">
      {/* 1. PAGE HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider mb-1">
            <span>SUPPORT &amp; TRUST</span>
            <span>·</span>
            <span className="text-[#BA1A1A]">DISPUTE ARBITRATION</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-2.5 py-0.5 text-[#00453D]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00453D] animate-pulse"></span>
              LIVE DATA
            </span>
          </div>
          <h1 className="font-heading text-2xl font-bold text-[#0B1C30]">Disputes</h1>
          <p className="font-body text-xs text-[#5D5E61] mt-0.5">
            Review buyer claims, inspect order evidence, update investigation status, and execute arbitrated settlement.
          </p>
        </div>

        {/* Right Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchDisputes}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E2E5] bg-white px-3 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF] transition-colors disabled:opacity-50"
          >
            <span className={loading ? "animate-spin" : ""}>🔄</span>
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </button>

          <button
            type="button"
            onClick={() => exportDisputesToCSV(disputes)}
            disabled={disputes.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs disabled:opacity-50"
          >
            <span>📥</span>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Mutation Feedback Banner */}
      {actionMsg && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs font-medium ${
            actionMsg.type === "success"
              ? "bg-[#EBF7F5] border-[#C6E4DF] text-[#00453D]"
              : "bg-[#FDF2F2] border-[#F8B4B4] text-[#BA1A1A]"
          }`}
        >
          <span>{actionMsg.text}</span>
          <button
            type="button"
            onClick={() => setActionMsg(null)}
            className="font-bold hover:underline"
          >
            &times;
          </button>
        </div>
      )}

      {/* 2. TOP KPI CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">TOTAL DISPUTES</span>
            <AlertTriangleIcon width={14} height={14} className="text-[#6F7976]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-[#0B1C30]">{totalDisputesKpi}</div>
          <span className="block font-body text-[10px] text-[#5D5E61]">All filed cases</span>
        </div>

        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#BA1A1A] uppercase">OPEN CASES</span>
            <span className="h-2 w-2 rounded-full bg-[#BA1A1A]"></span>
          </div>
          <div className="font-mono text-2xl font-extrabold text-[#BA1A1A]">{openDisputesKpi}</div>
          <span className="block font-body text-[10px] text-[#BA1A1A] font-medium">Requires investigation</span>
        </div>

        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#B45309] uppercase">UNDER REVIEW</span>
            <span className="h-2 w-2 rounded-full bg-[#B45309]"></span>
          </div>
          <div className="font-mono text-2xl font-extrabold text-[#B45309]">{reviewDisputesKpi}</div>
          <span className="block font-body text-[10px] text-[#5D5E61]">Evidence gathering</span>
        </div>

        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#00453D] uppercase">RESOLVED / SETTLED</span>
            <ShieldCheckIcon width={14} height={14} className="text-[#00453D]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-[#00453D]">{resolvedDisputesKpi}</div>
          <span className="block font-body text-[10px] text-[#005F54]">Settlement finalized</span>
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
            placeholder="Search by dispute ID, order ID, auction ID, or reason..."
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
            <option value="OPEN">Status: OPEN</option>
            <option value="UNDER_REVIEW">Status: UNDER_REVIEW</option>
            <option value="RESOLVED_REFUND">Status: RESOLVED_REFUND</option>
            <option value="RESOLVED_SELLER">Status: RESOLVED_SELLER</option>
            <option value="CANCELLED">Status: CANCELLED</option>
            <option value="RESOLVED">Status: RESOLVED</option>
            <option value="REFUNDED">Status: REFUNDED</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] px-3 py-2 font-body text-xs font-semibold text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
          >
            <option value="NEWEST">Sort: Newest First ⇅</option>
            <option value="OLDEST">Sort: Oldest First ⇅</option>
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

      {/* 4. DISPUTES TABLE */}
      <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-xs text-[#3F4946]">
            <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono text-[10px] border-b border-[#E2E2E5]">
              <tr>
                <th className="px-4 py-3.5">DISPUTE ID</th>
                <th className="px-4 py-3.5">ORDER ID</th>
                <th className="px-4 py-3.5">CLAIM REASON</th>
                <th className="px-4 py-3.5">STATUS</th>
                <th className="px-4 py-3.5">FILED DATE</th>
                <th className="px-4 py-3.5 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E2E5]">
              {loading && disputes.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-4 py-12 text-center text-[#6F7976]">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#00453D] border-t-transparent"></span>
                      <span className="font-semibold text-xs text-[#0B1C30]">Loading disputes from gateway...</span>
                    </div>
                  </td>
                </tr>
              )}

              {!loading && disputes.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-4 py-12 text-center text-[#6F7976] font-body space-y-1">
                    <ShieldCheckIcon width={28} height={28} className="mx-auto text-[#00453D]" />
                    <p className="font-bold text-sm text-[#0B1C30]">No disputes reported</p>
                    <p className="text-xs text-[#5D5E61]">All order fulfillment transactions are proceeding normally.</p>
                  </td>
                </tr>
              )}

              {paginatedDisputes.map((d) => {
                const did = d.dispute_id || d.id || "—";
                const formattedDid = did.startsWith("DIS-") ? did : `DIS-${shortId(did, 8)}`;
                const isSelected = selectedDispute && (selectedDispute.dispute_id || selectedDispute.id) === did;

                return (
                  <tr
                    key={did}
                    onClick={() => handleSelectDispute(d)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[#EBF7F5]/80 font-medium border-l-4 border-l-[#00453D]"
                        : "hover:bg-[#F0F5FA]"
                    }`}
                  >
                    <td className="px-4 py-3.5 font-mono font-bold text-xs text-[#BA1A1A]">
                      {formattedDid}
                    </td>

                    <td className="px-4 py-3.5 font-mono text-xs text-[#00453D]">
                      {d.order_id ? `#${shortId(d.order_id, 10)}` : "—"}
                    </td>

                    <td className="px-4 py-3.5 max-w-xs truncate font-medium text-[#0B1C30]">
                      {d.reason || "General Dispute"}
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded font-mono text-[9px] font-bold uppercase tracking-wider ${getStatusBadge(
                          d.status
                        )}`}
                      >
                        {d.status || "OPEN"}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 font-body text-xs text-[#5D5E61]">
                      {formatDate(d.created_at)}
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectDispute(d);
                        }}
                        className="font-mono text-xs font-bold text-[#00453D] hover:underline"
                      >
                        INSPECT →
                      </button>
                    </td>
                  </tr>
                );
              })}

              {disputes.length > 0 && paginatedDisputes.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-4 py-12 text-center text-[#6F7976] font-body space-y-2">
                    <p className="font-bold text-sm text-[#0B1C30]">No disputes match your current filter.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setStatusFilter("ALL");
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
            of <strong className="text-[#0B1C30]">{totalRecords}</strong> disputes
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

      {/* 5. SELECTED DISPUTE INVESTIGATION & ARBITRATION PANEL */}
      {selectedDispute && (
        <div className="rounded-xl border border-[#BA1A1A]/30 bg-white p-6 shadow-md space-y-6 animate-fadeIn">
          {/* HEADER */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E2E5] pb-5">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-mono text-lg font-bold text-[#BA1A1A]">
                  #{selectedDispute.dispute_id || selectedDispute.id}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase ${getStatusBadge(
                    selectedDispute.status
                  )}`}
                >
                  {selectedDispute.status || "OPEN"}
                </span>
                {loadingDetail && <span className="font-mono text-[10px] text-[#00453D] animate-pulse">Syncing...</span>}
              </div>

              <div className="flex items-center gap-2 text-xs text-[#5D5E61] mt-1 font-body">
                <span>Filed on {formatDate(selectedDispute.created_at)}</span>
                {selectedDispute.order_id && (
                  <>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() => onSelectOrderForDrawer && onSelectOrderForDrawer({ id: selectedDispute.order_id })}
                      className="font-mono text-xs font-bold text-[#00453D] hover:underline"
                    >
                      Order #{shortId(selectedDispute.order_id, 10)} →
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  const curr = (selectedDispute.status || "").toUpperCase();
                  const validStatuses = ["OPEN", "UNDER_REVIEW", "CANCELLED"];
                  setNewStatusValue(validStatuses.includes(curr) ? curr : "UNDER_REVIEW");
                  setShowStatusModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E2E5] bg-white px-3.5 py-2 text-xs font-bold text-[#0B1C30] hover:bg-[#F8F9FF] transition-colors"
              >
                <span>⚙️</span>
                <span>Update Status</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setResolveForm({
                    status: "RESOLVED_REFUND",
                    resolution: selectedDispute.resolution || "",
                  });
                  setShowResolveModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs"
              >
                <span>⚖️</span>
                <span>Arbitrate &amp; Resolve</span>
              </button>
            </div>
          </div>

          {/* DISPUTE PARAMETERS GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Case Details Card */}
            <div className="rounded-xl border border-[#E2E2E5] bg-white p-5 space-y-3">
              <h4 className="font-heading font-bold text-xs text-[#0B1C30] border-b border-[#E2E2E5] pb-2">
                CLAIM DETAILS
              </h4>

              <div className="space-y-2 text-xs font-body">
                <div>
                  <span className="font-mono text-[10px] text-[#6F7976] uppercase block">Reason</span>
                  <span className="font-bold text-[#0B1C30]">{selectedDispute.reason || "Not specified"}</span>
                </div>

                <div>
                  <span className="font-mono text-[10px] text-[#6F7976] uppercase block">Description</span>
                  <p className="text-[#3F4946] bg-[#F8F9FF] p-2.5 rounded border border-[#E2E2E5] mt-0.5 leading-relaxed">
                    {selectedDispute.description || "No description provided by claimant."}
                  </p>
                </div>
              </div>
            </div>

            {/* Parties & Resolution Card */}
            <div className="rounded-xl border border-[#E2E2E5] bg-white p-5 space-y-3">
              <h4 className="font-heading font-bold text-xs text-[#0B1C30] border-b border-[#E2E2E5] pb-2">
                ENTITIES &amp; ARBITRATION
              </h4>

              <div className="space-y-2 text-xs font-body">
                <div className="flex justify-between">
                  <span className="text-[#5D5E61]">Buyer ID:</span>
                  <span className="font-mono font-bold text-[#0B1C30]">{selectedDispute.buyer_id || "—"}</span>
                </div>

                <div className="flex justify-between">
                  <span className="text-[#5D5E61]">Seller ID:</span>
                  <span className="font-mono font-bold text-[#0B1C30]">{selectedDispute.seller_id || "—"}</span>
                </div>

                {selectedDispute.auction_id && (
                  <div className="flex justify-between">
                    <span className="text-[#5D5E61]">Auction ID:</span>
                    <span className="font-mono font-bold text-[#00453D]">#{shortId(selectedDispute.auction_id, 10)}</span>
                  </div>
                )}

                <div className="border-t border-[#E2E2E5] pt-2">
                  <span className="font-mono text-[10px] text-[#6F7976] uppercase block">Resolution</span>
                  <p className="font-medium text-[#00453D] mt-0.5">
                    {selectedDispute.resolution || "Pending arbitration by administrator."}
                  </p>
                  {selectedDispute.resolved_by && (
                    <span className="font-mono text-[10px] text-[#6F7976] block mt-1">
                      Resolved by: {selectedDispute.resolved_by} ({formatDate(selectedDispute.resolved_at)})
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* UPDATE STATUS MODAL */}
      {showStatusModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs font-body">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E2E5]">
            <h3 className="font-heading font-bold text-base text-[#0B1C30]">
              Update Dispute Status
            </h3>

            <form onSubmit={handleUpdateStatus} className="space-y-4">
              <div>
                <label className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase mb-1">
                  Investigation Status
                </label>
                <select
                  required
                  value={newStatusValue}
                  onChange={(e) => setNewStatusValue(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] p-2.5 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E2E2E5]">
                <button
                  type="button"
                  onClick={() => setShowStatusModal(false)}
                  className="rounded-lg border border-[#E2E2E5] bg-white px-4 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingMutation}
                  className="rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors disabled:opacity-50"
                >
                  {submittingMutation ? "Updating..." : "Update Status"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESOLVE DISPUTE MODAL */}
      {showResolveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs font-body">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E2E5]">
            <div className="flex items-center gap-2 text-[#00453D]">
              <ShieldCheckIcon width={20} height={20} />
              <h3 className="font-heading font-bold text-base text-[#0B1C30]">
                Arbitrate &amp; Resolve Dispute
              </h3>
            </div>

            <p className="text-xs text-[#5D5E61]">
              Enter final binding settlement notes and outcome status:
            </p>

            <form onSubmit={handleResolveDispute} className="space-y-4">
              <div>
                <label className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase mb-1">
                  Resolution Status
                </label>
                <select
                  required
                  value={resolveForm.status}
                  onChange={(e) => setResolveForm({ ...resolveForm, status: e.target.value })}
                  className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] p-2.5 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
                >
                  <option value="RESOLVED_REFUND">
                    REFUND BUYER (Buyer refund awarded)
                  </option>
                  <option value="RESOLVED_SELLER">
                    RELEASE TO SELLER (Claim dismissed / seller paid)
                  </option>
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase mb-1">
                  Arbitration Resolution Notes
                </label>
                <textarea
                  required
                  rows={3}
                  value={resolveForm.resolution}
                  onChange={(e) => setResolveForm({ ...resolveForm, resolution: e.target.value })}
                  placeholder="Describe arbitration basis and payout/refund directive..."
                  className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] p-2.5 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E2E2E5]">
                <button
                  type="button"
                  onClick={() => setShowResolveModal(false)}
                  className="rounded-lg border border-[#E2E2E5] bg-white px-4 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingMutation || !resolveForm.resolution}
                  className="rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors disabled:opacity-50"
                >
                  {submittingMutation ? "Submitting..." : "Submit Resolution"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
