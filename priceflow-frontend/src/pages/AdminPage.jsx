import React, { useEffect, useState } from "react";
import { getAdminUsers, getAdminAuctions, cancelAdminAuction, getMatches } from "../api/auctions";
import { useAuth } from "../hooks/useAuth";
import StatusBadge from "../components/ui/StatusBadge";
import AdminLayout from "../components/layout/AdminLayout";
import { ShieldCheckIcon, ClockIcon, UserIcon, TrendingUpIcon, ArrowRightIcon } from "../components/ui/icons";
import { Link } from "react-router-dom";
import { formatDate, formatCurrency, shortId } from "../utils/formatters";

function AdminThumbnail({ src, title, id }) {
  const [error, setError] = useState(false);

  useEffect(() => {
    setError(false);
  }, [src]);

  const showImage = Boolean(src) && !error;

  return (
    <div className="h-8 w-8 shrink-0 overflow-hidden rounded bg-gradient-to-br from-[#00453D] to-[#0B1C30] flex items-center justify-center text-white text-[9px] font-bold font-mono">
      {showImage ? (
        <img
          src={src}
          alt={title || "Thumbnail"}
          onError={() => setError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>#{shortId(id, 3)}</span>
      )}
    </div>
  );
}

export default function AdminPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [users, setUsers] = useState([]);
  const [auctions, setAuctions] = useState([]);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionMsg, setActionMsg] = useState(null);

  async function loadAdminData() {
    setLoading(true);
    setError(null);
    try {
      const [uRes, aRes, mRes] = await Promise.allSettled([
        getAdminUsers(),
        getAdminAuctions(),
        getMatches(),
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
    } catch {
      setError("Admin access denied or failed to load system records.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdminData();
  }, []);

  async function handleCancel(auctionId) {
    if (!window.confirm(`Are you sure you want to cancel auction #${auctionId}?`)) return;
    setActionMsg(null);
    try {
      await cancelAdminAuction(auctionId);
      setActionMsg(`Auction #${auctionId} cancelled successfully.`);
      loadAdminData();
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to cancel auction.");
    }
  }

  const openAuctions = auctions.filter((a) => a.status === "OPEN");

  return (
    <AdminLayout activeTab={activeTab} setActiveTab={setActiveTab}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#0B1C30] flex items-center gap-2">
              <ShieldCheckIcon width={24} height={24} className="text-[#00453D]" />
              Platform Operations Console
            </h1>
            <p className="font-body text-xs text-[#5D5E61] mt-1">
              Gateway user moderation, auction lifecycle controls, and orderbook execution logs.
            </p>
          </div>

          <button
            type="button"
            onClick={loadAdminData}
            className="font-body text-xs font-semibold text-[#005F54] hover:underline flex items-center gap-1"
          >
            Refresh Records &rarr;
          </button>
        </div>

        {/* Action / Error Alerts */}
        {actionMsg && (
          <div className="rounded-md bg-[#E8F5F2] border border-[#8CD6C8] p-3 font-body text-xs font-semibold text-[#00453D]">
            {actionMsg}
          </div>
        )}

        {error && (
          <div className="rounded-md bg-rose-50 border border-[#BEC9C5] p-3 font-body text-xs font-semibold text-[#BA1A1A]">
            {error}
          </div>
        )}

        {/* Overview Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-md border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-sm space-y-1">
            <span className="font-body text-[11px] font-semibold text-[#6F7976] uppercase tracking-wider">
              Registered Users
            </span>
            <div className="font-mono text-2xl font-bold text-[#0B1C30]">
              {loading ? "…" : users.length}
            </div>
            <span className="font-body text-[11px] text-[#005F54]">Gateway Auth Accounts</span>
          </div>

          <div className="rounded-md border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-sm space-y-1">
            <span className="font-body text-[11px] font-semibold text-[#6F7976] uppercase tracking-wider">
              Total Auctions
            </span>
            <div className="font-mono text-2xl font-bold text-[#0B1C30]">
              {loading ? "…" : auctions.length}
            </div>
            <span className="font-body text-[11px] text-[#5D5E61]">{openAuctions.length} currently live</span>
          </div>

          <div className="rounded-md border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-sm space-y-1">
            <span className="font-body text-[11px] font-semibold text-[#6F7976] uppercase tracking-wider">
              Live Active Auctions
            </span>
            <div className="font-mono text-2xl font-bold text-[#00453D]">
              {loading ? "…" : openAuctions.length}
            </div>
            <span className="font-body text-[11px] text-[#005F54]">Accepting bids</span>
          </div>

          <div className="rounded-md border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-sm space-y-1">
            <span className="font-body text-[11px] font-semibold text-[#6F7976] uppercase tracking-wider">
              Cleared Matches
            </span>
            <div className="font-mono text-2xl font-bold text-[#0B1C30]">
              {loading ? "…" : matches.length}
            </div>
            <span className="font-body text-[11px] text-[#5D5E61]">Settled orders</span>
          </div>
        </div>

        {/* TAB 1: Dashboard View */}
        {activeTab === "dashboard" && (
          <div className="space-y-6">
            <div className="rounded-md border border-[#E2E2E5] bg-[#FFFFFF] p-5 shadow-sm space-y-4">
              <h2 className="font-heading text-base font-bold text-[#0B1C30] border-b border-[#E2E2E5] pb-3">
                Recent System Auctions
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-body text-xs text-[#3F4946]">
                  <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono border-y border-[#E2E2E5]">
                    <tr>
                      <th className="px-4 py-3">Auction</th>
                      <th className="px-4 py-3">Starting Price</th>
                      <th className="px-4 py-3">Seller ID</th>
                      <th className="px-4 py-3">Start Date</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E2E5] font-mono">
                    {auctions.slice(0, 5).map((a) => (
                      <tr key={a.id} className="hover:bg-[#EFF4FF]">
                        <td className="px-4 py-3 font-bold text-[#0B1C30]">
                          <div className="flex items-center gap-2">
                            <AdminThumbnail src={a.image_url} title={a.title} id={a.id} />
                            <div>
                              <div className="font-body font-bold text-[#0B1C30]">
                                {a.title || `Auction #${shortId(a.id, 8)}`}
                              </div>
                              <div className="font-mono text-[10px] text-[#6F7976]">
                                #{shortId(a.id, 8)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-bold text-[#00453D]">{formatCurrency(a.starting_price)}</td>
                        <td className="px-4 py-3 text-[#5D5E61]">{shortId(a.seller_id, 8)}</td>
                        <td className="px-4 py-3 font-body">{formatDate(a.start_at)}</td>
                        <td className="px-4 py-3 font-body"><StatusBadge status={a.status} /></td>
                        <td className="px-4 py-3 text-right font-body">
                          <button
                            type="button"
                            onClick={() => setActiveTab("auctions")}
                            className="text-[#005F54] font-semibold hover:underline"
                          >
                            Manage &rr;
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Users Management Table */}
        {activeTab === "users" && (
          <div className="rounded-md border border-[#E2E2E5] bg-[#FFFFFF] shadow-sm space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-3">
              <h2 className="font-heading text-base font-bold text-[#0B1C30]">
                Registered Gateway Accounts ({users.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-body text-xs text-[#3F4946]">
                <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono border-y border-[#E2E2E5]">
                  <tr>
                    <th className="px-4 py-3">User ID</th>
                    <th className="px-4 py-3">Email Address</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E2E5] font-mono">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#EFF4FF]">
                      <td className="px-4 py-3.5 font-bold text-[#0B1C30]">{u.id}</td>
                      <td className="px-4 py-3.5 font-body text-[#0B1C30] font-medium">{u.email}</td>
                      <td className="px-4 py-3.5">
                        <span className="rounded bg-[#F8F9FF] px-2 py-0.5 font-bold uppercase text-[10px] text-[#00453D] border border-[#BEC9C5]">
                          {u.role || "USER"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-body">
                        <span className="text-[#005F54] font-semibold text-xs">Active</span>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && !loading && (
                    <tr>
                      <td colSpan="4" className="px-4 py-8 text-center text-[#6F7976] font-body">
                        No users loaded from admin endpoint.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: Auctions Moderation Table */}
        {activeTab === "auctions" && (
          <div className="rounded-md border border-[#E2E2E5] bg-[#FFFFFF] shadow-sm space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-3">
              <h2 className="font-heading text-base font-bold text-[#0B1C30]">
                Auctions Moderation Console ({auctions.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-body text-xs text-[#3F4946]">
                <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono border-y border-[#E2E2E5]">
                  <tr>
                    <th className="px-4 py-3">Auction</th>
                    <th className="px-4 py-3">Starting Price</th>
                    <th className="px-4 py-3">Seller ID</th>
                    <th className="px-4 py-3">Start Date</th>
                    <th className="px-4 py-3">Closes Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Moderation Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E2E5] font-mono">
                  {auctions.map((a) => (
                    <tr key={a.id} className="hover:bg-[#EFF4FF]">
                      <td className="px-4 py-3.5 font-bold text-[#0B1C30]">
                        <div className="flex items-center gap-2">
                          <AdminThumbnail src={a.image_url} title={a.title} id={a.id} />
                          <div>
                            <div className="font-body font-bold text-[#0B1C30]">
                              {a.title || `Auction #${shortId(a.id, 8)}`}
                            </div>
                            <div className="font-mono text-[10px] text-[#6F7976]">
                              #{shortId(a.id, 8)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#00453D]">{formatCurrency(a.starting_price)}</td>
                      <td className="px-4 py-3.5 text-[#5D5E61]">{shortId(a.seller_id, 8)}</td>
                      <td className="px-4 py-3.5 font-body">{formatDate(a.start_at)}</td>
                      <td className="px-4 py-3.5 font-body">{formatDate(a.closes_at)}</td>
                      <td className="px-4 py-3.5 font-body">
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right font-body">
                        {a.status === "OPEN" || a.status === "SCHEDULED" ? (
                          <button
                            type="button"
                            onClick={() => handleCancel(a.id)}
                            className="rounded bg-[#BA1A1A] px-3 py-1 font-body text-xs font-bold text-white hover:bg-[#93000A] transition-colors"
                          >
                            Cancel Auction
                          </button>
                        ) : (
                          <span className="text-[#6F7976] text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {auctions.length === 0 && !loading && (
                    <tr>
                      <td colSpan="7" className="px-4 py-8 text-center text-[#6F7976] font-body">
                        No auctions available.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: Matches Log */}
        {activeTab === "matches" && (
          <div className="rounded-md border border-[#E2E2E5] bg-[#FFFFFF] shadow-sm space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-3">
              <h2 className="font-heading text-base font-bold text-[#0B1C30]">
                Matched Trades Execution Log ({matches.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-body text-xs text-[#3F4946]">
                <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono border-y border-[#E2E2E5]">
                  <tr>
                    <th className="px-4 py-3">Match ID</th>
                    <th className="px-4 py-3">Auction ID</th>
                    <th className="px-4 py-3">Buyer ID</th>
                    <th className="px-4 py-3">Seller ID</th>
                    <th className="px-4 py-3">Matched Price</th>
                    <th className="px-4 py-3">Execution Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E2E5] font-mono">
                  {matches.map((m) => (
                    <tr key={m.id} className="hover:bg-[#EFF4FF]">
                      <td className="px-4 py-3.5 font-bold text-[#0B1C30]">#{shortId(m.id, 8)}</td>
                      <td className="px-4 py-3.5 text-[#3F4946]">#{shortId(m.auction_id, 8)}</td>
                      <td className="px-4 py-3.5 text-[#5D5E61]">{shortId(m.buyer_id, 8)}</td>
                      <td className="px-4 py-3.5 text-[#5D5E61]">{shortId(m.seller_id, 8)}</td>
                      <td className="px-4 py-3.5 font-bold text-[#00453D]">
                        {formatCurrency(m.price)}
                      </td>
                      <td className="px-4 py-3.5 font-body text-[#3F4946]">
                        {formatDate(m.matched_at)}
                      </td>
                    </tr>
                  ))}
                  {matches.length === 0 && !loading && (
                    <tr>
                      <td colSpan="6" className="px-4 py-8 text-center text-[#6F7976] font-body">
                        No matched trades recorded.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
