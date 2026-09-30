import React, { useState, useEffect, useCallback } from "react";
import { formatCurrency, formatDate, shortId, formatUserDisplay } from "../../utils/formatters";
import {
  getAdminUsers,
  getAdminRoles,
  getAdminPermissions,
  getUserPermissions,
  assignRoleToUser,
  removeRoleFromUser,
  assignPermissionToUser,
  removePermissionFromUser,
} from "../../api/admin";
import {
  UserIcon,
  SearchIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  ExternalLinkIcon,
  ClockIcon,
  TrendingUpIcon,
  LockIcon,
} from "../ui/icons";

// CSV Export Helper for Admin Users
export function exportUsersToCSV(usersList) {
  if (!usersList || usersList.length === 0) return;
  const headers = ["User ID", "Name", "Username", "Email", "Role", "Created Date"];
  const rows = usersList.map((u) => [
    u.id || u.user_id,
    `"${(u.name || u.full_name || "").replace(/"/g, '""')}"`,
    `"${(u.username || "").replace(/"/g, '""')}"`,
    `"${(u.email || "").replace(/"/g, '""')}"`,
    u.is_admin ? "ADMIN" : (u.role || "USER"),
    u.created_at || "",
  ]);

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `priceflow_users_export_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function AdminUsersView({ users = [], onRefresh, onSelectOrderForDrawer }) {
  // Filter & Search States
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("NEWEST");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Selected User State for Detail Panel
  const [selectedUser, setSelectedUser] = useState(null);
  const [userPermissions, setUserPermissions] = useState([]);
  const [availableRoles, setAvailableRoles] = useState([]);
  const [availablePermissions, setAvailablePermissions] = useState([]);
  const [loadingRBAC, setLoadingRBAC] = useState(false);
  const [rbacActionMsg, setRbacActionMsg] = useState(null);

  // Modals for Role / Permission Assignment
  const [showAssignRoleModal, setShowAssignRoleModal] = useState(false);
  const [selectedRoleToAssign, setSelectedRoleToAssign] = useState("");
  const [showAssignPermModal, setShowAssignPermModal] = useState(false);
  const [selectedPermToAssign, setSelectedPermToAssign] = useState("");
  const [submittingMutation, setSubmittingMutation] = useState(false);

  // Load available roles and permissions once
  useEffect(() => {
    async function loadRBACMeta() {
      try {
        const [rolesRes, permsRes] = await Promise.allSettled([
          getAdminRoles(),
          getAdminPermissions(),
        ]);
        if (rolesRes.status === "fulfilled" && Array.isArray(rolesRes.value.data)) {
          setAvailableRoles(rolesRes.value.data);
        }
        if (permsRes.status === "fulfilled" && Array.isArray(permsRes.value.data)) {
          setAvailablePermissions(permsRes.value.data);
        }
      } catch (err) {
        console.warn("Could not load roles or permissions:", err);
      }
    }
    loadRBACMeta();
  }, []);

  // Fetch permissions for the selected user
  const fetchSelectedUserPermissions = useCallback(async (userId) => {
    if (!userId) return;
    setLoadingRBAC(true);
    try {
      const res = await getUserPermissions(userId);
      if (Array.isArray(res.data)) {
        setUserPermissions(res.data);
      } else {
        setUserPermissions([]);
      }
    } catch (err) {
      console.warn("Could not fetch user permissions:", err);
      setUserPermissions([]);
    } finally {
      setLoadingRBAC(false);
    }
  }, []);

  // Filter Users
  const filteredUsers = (users || []).filter((u) => {
    const q = searchQuery.toLowerCase().trim();
    const nameStr = (u.name || u.full_name || "").toLowerCase();
    const usernameStr = (u.username || "").toLowerCase();
    const emailStr = (u.email || "").toLowerCase();
    const idStr = (u.id || u.user_id || "").toLowerCase();

    const matchesQuery = !q || nameStr.includes(q) || usernameStr.includes(q) || emailStr.includes(q) || idStr.includes(q);
    const userRole = u.is_admin ? "ADMIN" : (u.role || "USER").toUpperCase();
    const matchesRole = roleFilter === "ALL" || userRole === roleFilter;

    return matchesQuery && matchesRole;
  });

  // Sort Users
  const sortedUsers = [...filteredUsers].sort((a, b) => {
    if (sortBy === "OLDEST") return new Date(a.created_at || 0) - new Date(b.created_at || 0);
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  // Pagination
  const totalRecords = sortedUsers.length;
  const totalPages = Math.ceil(totalRecords / rowsPerPage) || 1;
  const paginatedUsers = sortedUsers.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  // Keep selected user synced
  useEffect(() => {
    if (!selectedUser && users.length > 0) {
      setSelectedUser(users[0]);
    } else if (selectedUser) {
      const found = users.find((u) => (u.id || u.user_id) === (selectedUser.id || selectedUser.user_id));
      if (found) setSelectedUser(found);
    }
  }, [users, selectedUser]);

  useEffect(() => {
    const uid = selectedUser?.id || selectedUser?.user_id;
    if (uid) {
      fetchSelectedUserPermissions(uid);
    }
  }, [selectedUser, fetchSelectedUserPermissions]);

  // Handle Role Assignment
  const handleAssignRole = async (e) => {
    e.preventDefault();
    const uid = selectedUser?.id || selectedUser?.user_id;
    if (!uid || !selectedRoleToAssign) return;

    setSubmittingMutation(true);
    setRbacActionMsg(null);
    try {
      await assignRoleToUser(uid, selectedRoleToAssign);
      setRbacActionMsg({ type: "success", text: "Role assigned successfully." });
      setShowAssignRoleModal(false);
      setSelectedRoleToAssign("");
      if (onRefresh) onRefresh();
    } catch (err) {
      setRbacActionMsg({ type: "error", text: err?.response?.data?.error || "Failed to assign role." });
    } finally {
      setSubmittingMutation(false);
    }
  };

  // Handle Role Removal
  const handleRemoveRole = async (roleId) => {
    const uid = selectedUser?.id || selectedUser?.user_id;
    if (!uid || !roleId) return;

    if (!window.confirm("Are you sure you want to remove this role from user?")) return;

    setSubmittingMutation(true);
    setRbacActionMsg(null);
    try {
      await removeRoleFromUser(uid, roleId);
      setRbacActionMsg({ type: "success", text: "Role removed successfully." });
      if (onRefresh) onRefresh();
    } catch (err) {
      setRbacActionMsg({ type: "error", text: err?.response?.data?.error || "Failed to remove role." });
    } finally {
      setSubmittingMutation(false);
    }
  };

  // Handle Permission Assignment
  const handleAssignPermission = async (e) => {
    e.preventDefault();
    const uid = selectedUser?.id || selectedUser?.user_id;
    if (!uid || !selectedPermToAssign) return;

    setSubmittingMutation(true);
    setRbacActionMsg(null);
    try {
      await assignPermissionToUser(uid, selectedPermToAssign);
      setRbacActionMsg({ type: "success", text: "Permission granted to user successfully." });
      setShowAssignPermModal(false);
      setSelectedPermToAssign("");
      fetchSelectedUserPermissions(uid);
    } catch (err) {
      setRbacActionMsg({ type: "error", text: err?.response?.data?.error || "Failed to assign permission." });
    } finally {
      setSubmittingMutation(false);
    }
  };

  // Handle Permission Removal
  const handleRemovePermission = async (permId) => {
    const uid = selectedUser?.id || selectedUser?.user_id;
    if (!uid || !permId) return;

    if (!window.confirm("Are you sure you want to revoke this permission from user?")) return;

    setSubmittingMutation(true);
    setRbacActionMsg(null);
    try {
      await removePermissionFromUser(uid, permId);
      setRbacActionMsg({ type: "success", text: "Permission revoked successfully." });
      fetchSelectedUserPermissions(uid);
    } catch (err) {
      setRbacActionMsg({ type: "error", text: err?.response?.data?.error || "Failed to revoke permission." });
    } finally {
      setSubmittingMutation(false);
    }
  };

  // Real KPI calculations from users array
  const totalUsersCount = users.length;
  const adminUsersCount = users.filter((u) => u.is_admin || u.role === "ADMIN").length;
  const standardUsersCount = totalUsersCount - adminUsersCount;

  return (
    <div className="space-y-6 font-body text-xs text-[#3F4946]">
      {/* 1. PAGE HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider mb-1">
            <span>USERS</span>
            <span>·</span>
            <span className="text-[#00453D]">ALL USERS</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-2.5 py-0.5 text-[#00453D]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00453D] animate-pulse"></span>
              LIVE DATA
            </span>
          </div>
          <h1 className="font-heading text-2xl font-bold text-[#0B1C30]">Users</h1>
          <p className="font-body text-xs text-[#5D5E61] mt-0.5">
            Manage marketplace accounts, administrative roles, and user permissions.
          </p>
        </div>

        {/* Right Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E2E5] bg-white px-3 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF] transition-colors"
          >
            <span>🔄</span>
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => exportUsersToCSV(users)}
            disabled={users.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs disabled:opacity-50"
          >
            <span>📥</span>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Mutation Feedback Banner */}
      {rbacActionMsg && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs font-medium ${
            rbacActionMsg.type === "success"
              ? "bg-[#EBF7F5] border-[#C6E4DF] text-[#00453D]"
              : "bg-[#FDF2F2] border-[#F8B4B4] text-[#BA1A1A]"
          }`}
        >
          <span>{rbacActionMsg.text}</span>
          <button
            type="button"
            onClick={() => setRbacActionMsg(null)}
            className="font-bold hover:underline"
          >
            &times;
          </button>
        </div>
      )}

      {/* 2. TOP KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">TOTAL USERS</span>
            <UserIcon width={14} height={14} className="text-[#6F7976]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-[#0B1C30]">{totalUsersCount}</div>
          <span className="block font-body text-[10px] text-[#5D5E61]">Registered marketplace accounts</span>
        </div>

        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">STANDARD TRADERS</span>
            <span className="rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#00453D]">
              {totalUsersCount > 0 ? `${Math.round((standardUsersCount / totalUsersCount) * 100)}%` : "0%"}
            </span>
          </div>
          <div className="font-mono text-2xl font-extrabold text-[#00453D]">{standardUsersCount}</div>
          <span className="block font-body text-[10px] text-[#5D5E61]">Buyers & sellers</span>
        </div>

        <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">ADMINISTRATORS</span>
            <ShieldCheckIcon width={14} height={14} className="text-[#00453D]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-[#0B1C30]">{adminUsersCount}</div>
          <span className="block font-body text-[10px] text-[#5D5E61]">Privileged operations staff</span>
        </div>
      </div>

      {/* 3. SEARCH & FILTER BAR */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-[#E2E2E5] shadow-xs">
        <div className="relative flex-1 max-w-md">
          <SearchIcon width={15} height={15} className="absolute left-3.5 top-3 text-[#6F7976]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, username, email, or user ID..."
            className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] pl-9 pr-3 py-2 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] px-3 py-2 font-body text-xs font-semibold text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
          >
            <option value="ALL">Role: All Roles</option>
            <option value="USER">Role: USER</option>
            <option value="ADMIN">Role: ADMIN</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] px-3 py-2 font-body text-xs font-semibold text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
          >
            <option value="NEWEST">Sort: Newest Users ⇅</option>
            <option value="OLDEST">Sort: Oldest Users ⇅</option>
          </select>

          {(searchQuery || roleFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setRoleFilter("ALL");
              }}
              className="rounded-lg bg-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#CBD5E1]"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* 4. USERS TABLE */}
      <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-xs text-[#3F4946]">
            <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono text-[10px] border-b border-[#E2E2E5]">
              <tr>
                <th className="px-4 py-3.5">USER</th>
                <th className="px-4 py-3.5">USER ID</th>
                <th className="px-4 py-3.5">EMAIL</th>
                <th className="px-4 py-3.5">ROLE</th>
                <th className="px-4 py-3.5">REGISTERED</th>
                <th className="px-4 py-3.5 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E2E5]">
              {users.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-4 py-12 text-center text-[#6F7976] font-body">
                    <UserIcon width={28} height={28} className="mx-auto mb-2 text-[#6F7976]" />
                    <p className="font-bold text-sm text-[#0B1C30]">No users found</p>
                    <p className="text-xs text-[#5D5E61]">Registered user accounts will appear here.</p>
                  </td>
                </tr>
              )}

              {paginatedUsers.map((u) => {
                const uid = u.id || u.user_id;
                const formattedUid = uid ? (uid.startsWith("#") ? uid : `#${uid}`) : "—";
                const isSelected = selectedUser && (selectedUser.id || selectedUser.user_id) === uid;
                const isAdmin = u.is_admin || u.role === "ADMIN";
                const displayName = formatUserDisplay(u);

                return (
                  <tr
                    key={uid}
                    onClick={() => setSelectedUser(u)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[#EBF7F5]/80 font-medium border-l-4 border-l-[#00453D]"
                        : "hover:bg-[#F0F5FA]"
                    }`}
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-[#00453D] text-white flex items-center justify-center font-bold text-xs shrink-0 font-mono">
                          {displayName.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-bold text-[#0B1C30] text-xs">{displayName}</div>
                          {u.username && (
                            <span className="font-mono text-[10px] text-[#6F7976] block">
                              @{u.username.replace(/^@/, "")}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 font-mono font-bold text-xs text-[#00453D]">
                      {formattedUid}
                    </td>

                    <td className="px-4 py-3.5 font-mono text-xs text-[#0B1C30]">
                      {u.email || "—"}
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded font-mono text-[9px] font-bold uppercase ${
                          isAdmin ? "bg-[#00453D] text-white" : "bg-[#E2E8F0] text-[#3F4946]"
                        }`}
                      >
                        {isAdmin ? "ADMIN" : "USER"}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 font-body text-xs text-[#5D5E61]">
                      {formatDate(u.created_at)}
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedUser(u);
                        }}
                        className="font-mono text-xs font-bold text-[#00453D] hover:underline"
                      >
                        INSPECT →
                      </button>
                    </td>
                  </tr>
                );
              })}

              {users.length > 0 && paginatedUsers.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-4 py-12 text-center text-[#6F7976] font-body space-y-2">
                    <p className="font-bold text-sm text-[#0B1C30]">No users match your current filter.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setRoleFilter("ALL");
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
              {users.length === 0 ? 0 : Math.min(1, sortedUsers.length)}–
              {Math.min(rowsPerPage, sortedUsers.length)}
            </strong>{" "}
            of <strong className="text-[#0B1C30]">{totalRecords}</strong> users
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

      {/* 5. SELECTED USER DETAIL & RBAC MANAGEMENT PANEL */}
      {selectedUser && (
        <div className="rounded-xl border border-[#00453D]/30 bg-white p-6 shadow-md space-y-6 animate-fadeIn">
          {/* USER HEADER */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E2E5] pb-5">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-[#00453D] text-white flex items-center justify-center font-bold text-base font-mono shadow-xs shrink-0">
                {formatUserDisplay(selectedUser).slice(0, 2).toUpperCase()}
              </div>

              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="font-heading text-lg font-bold text-[#0B1C30]">
                    {formatUserDisplay(selectedUser)}
                  </h3>
                  <span className="font-mono text-xs font-bold text-[#00453D]">
                    #{selectedUser.id || selectedUser.user_id}
                  </span>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase ${
                      selectedUser.is_admin
                        ? "bg-[#00453D] text-white"
                        : "bg-[#E2E8F0] text-[#3F4946]"
                    }`}
                  >
                    {selectedUser.is_admin ? "ADMINISTRATOR" : "STANDARD USER"}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs text-[#5D5E61] mt-1 font-body">
                  <span>{selectedUser.email}</span>
                  <span>·</span>
                  <span>Registered {formatDate(selectedUser.created_at)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => setShowAssignRoleModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00453D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs"
              >
                <span>➕</span>
                <span>Assign Role</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAssignPermModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E2E5] bg-white px-3.5 py-2 text-xs font-bold text-[#0B1C30] hover:bg-[#F8F9FF] transition-colors"
              >
                <span>🔑</span>
                <span>Assign Direct Permission</span>
              </button>
            </div>
          </div>

          {/* USER ROLES & PERMISSIONS SECTION */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Roles Card */}
            <div className="rounded-xl border border-[#E2E2E5] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-2">
                <div className="flex items-center gap-2">
                  <ShieldCheckIcon width={16} height={16} className="text-[#00453D]" />
                  <h4 className="font-heading font-bold text-xs text-[#0B1C30]">
                    ROLE MEMBERSHIP
                  </h4>
                </div>
                <span className="font-mono text-[10px] text-[#6F7976]">
                  {selectedUser.is_admin ? "Admin Role Active" : "Standard Role"}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#F8F9FF] border border-[#E2E2E5]">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#0B1C30]">
                      {selectedUser.is_admin ? "ADMINISTRATOR" : "USER (Default)"}
                    </span>
                    <span className="block font-body text-[10px] text-[#5D5E61]">
                      {selectedUser.is_admin
                        ? "Full administrative console access"
                        : "Standard marketplace bidding and buying"}
                    </span>
                  </div>
                  <span className="font-mono text-[9px] font-bold text-[#00453D] bg-[#EBF7F5] px-2 py-0.5 rounded border border-[#C6E4DF]">
                    PRIMARY
                  </span>
                </div>
              </div>
            </div>

            {/* Direct Permissions Card */}
            <div className="rounded-xl border border-[#E2E2E5] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-2">
                <div className="flex items-center gap-2">
                  <LockIcon width={16} height={16} className="text-[#00453D]" />
                  <h4 className="font-heading font-bold text-xs text-[#0B1C30]">
                    DIRECT PERMISSIONS ({userPermissions.length})
                  </h4>
                </div>
                {loadingRBAC && <span className="font-mono text-[10px] text-[#00453D] animate-pulse">Loading...</span>}
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto no-scrollbar">
                {userPermissions.length === 0 && !loadingRBAC && (
                  <p className="font-body text-xs text-[#6F7976] py-3 text-center">
                    No direct custom permissions assigned to this user.
                  </p>
                )}

                {userPermissions.map((perm) => (
                  <div
                    key={perm.id || perm.permission_id}
                    className="flex items-center justify-between p-2 rounded-lg bg-[#F8F9FF] border border-[#E2E2E5]"
                  >
                    <div>
                      <span className="font-mono text-xs font-bold text-[#0B1C30]">
                        {perm.name || perm.id}
                      </span>
                      {perm.description && (
                        <span className="block font-body text-[10px] text-[#5D5E61]">
                          {perm.description}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={submittingMutation}
                      onClick={() => handleRemovePermission(perm.id || perm.permission_id)}
                      className="font-mono text-[10px] font-bold text-[#BA1A1A] hover:underline"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ASSIGN ROLE MODAL */}
      {showAssignRoleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs font-body">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E2E5]">
            <div className="flex items-center gap-2 text-[#00453D]">
              <ShieldCheckIcon width={20} height={20} />
              <h3 className="font-heading font-bold text-base text-[#0B1C30]">
                Assign Role to User
              </h3>
            </div>

            <p className="text-xs text-[#5D5E61]">
              Select an administrative role to assign to{" "}
              <strong className="text-[#0B1C30]">{formatUserDisplay(selectedUser)}</strong>:
            </p>

            <form onSubmit={handleAssignRole} className="space-y-4">
              <div>
                <label className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase mb-1">
                  Select Role
                </label>
                <select
                  required
                  value={selectedRoleToAssign}
                  onChange={(e) => setSelectedRoleToAssign(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] p-2.5 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
                >
                  <option value="">-- Choose Role --</option>
                  {availableRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.id})
                    </option>
                  ))}
                </select>
                {availableRoles.length === 0 && (
                  <p className="text-[10px] text-[#BA1A1A] mt-1">
                    No roles found on backend. Create roles in Access Control &gt; Roles.
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E2E2E5]">
                <button
                  type="button"
                  onClick={() => setShowAssignRoleModal(false)}
                  className="rounded-lg border border-[#E2E2E5] bg-white px-4 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingMutation || !selectedRoleToAssign}
                  className="rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors disabled:opacity-50"
                >
                  {submittingMutation ? "Assigning..." : "Assign Role"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASSIGN DIRECT PERMISSION MODAL */}
      {showAssignPermModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs font-body">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E2E5]">
            <div className="flex items-center gap-2 text-[#00453D]">
              <LockIcon width={20} height={20} />
              <h3 className="font-heading font-bold text-base text-[#0B1C30]">
                Assign Direct Permission
              </h3>
            </div>

            <p className="text-xs text-[#5D5E61]">
              Grant direct system permission to{" "}
              <strong className="text-[#0B1C30]">{formatUserDisplay(selectedUser)}</strong>:
            </p>

            <form onSubmit={handleAssignPermission} className="space-y-4">
              <div>
                <label className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase mb-1">
                  Select Permission
                </label>
                <select
                  required
                  value={selectedPermToAssign}
                  onChange={(e) => setSelectedPermToAssign(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] p-2.5 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
                >
                  <option value="">-- Choose Permission --</option>
                  {availablePermissions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.id})
                    </option>
                  ))}
                </select>
                {availablePermissions.length === 0 && (
                  <p className="text-[10px] text-[#BA1A1A] mt-1">
                    No permissions found on backend. Create permissions in Access Control &gt; Permissions.
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E2E2E5]">
                <button
                  type="button"
                  onClick={() => setShowAssignPermModal(false)}
                  className="rounded-lg border border-[#E2E2E5] bg-white px-4 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingMutation || !selectedPermToAssign}
                  className="rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors disabled:opacity-50"
                >
                  {submittingMutation ? "Assigning..." : "Assign Permission"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
