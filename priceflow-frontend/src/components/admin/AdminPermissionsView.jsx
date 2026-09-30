import React, { useState, useEffect, useCallback } from "react";
import { formatDate, shortId } from "../../utils/formatters";
import { getAdminPermissions } from "../../api/admin";
import {
  SearchIcon,
  LockIcon,
} from "../ui/icons";

export default function AdminPermissionsView({ onRefresh, onNavigateRoles }) {
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPermission, setSelectedPermission] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  // Fetch built-in permissions
  const fetchPermissions = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await getAdminPermissions();

      if (Array.isArray(res.data)) {
        setPermissions(res.data);
      } else if (
        res.data?.permissions &&
        Array.isArray(res.data.permissions)
      ) {
        setPermissions(res.data.permissions);
      } else {
        setPermissions([]);
      }
    } catch (err) {
      console.error("Failed to load permissions:", err);
      setError("Failed to load permissions from backend API.");
      setPermissions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPermissions();
  }, [fetchPermissions]);

  // Keep selected permission synced
  useEffect(() => {
    if (permissions.length > 0 && !selectedPermission) {
      setSelectedPermission(permissions[0]);
    } else if (selectedPermission) {
      const found = permissions.find(
        (permission) => permission.id === selectedPermission.id
      );

      if (found) {
        setSelectedPermission(found);
      } else {
        setSelectedPermission(permissions[0] || null);
      }
    }
  }, [permissions, selectedPermission]);

  // Filter permissions
  const filteredPermissions = permissions.filter((permission) => {
    const query = searchQuery.toLowerCase().trim();

    return (
      !query ||
      (permission.name || "").toLowerCase().includes(query) ||
      (permission.id || "").toLowerCase().includes(query) ||
      (permission.description || "").toLowerCase().includes(query)
    );
  });

  // Reset pagination when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // Pagination
  const totalRecords = filteredPermissions.length;
  const totalPages = Math.ceil(totalRecords / rowsPerPage) || 1;

  const paginatedPerms = filteredPermissions.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  const firstRecord =
    totalRecords === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1;

  const lastRecord =
    totalRecords === 0
      ? 0
      : Math.min(currentPage * rowsPerPage, totalRecords);

  return (
    <div className="space-y-6 font-body text-xs text-[#3F4946]">
      {/* 1. PAGE HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider mb-1">
            <span>ACCESS CONTROL</span>
            <span>·</span>

            <span className="text-[#00453D]">PERMISSIONS</span>

            <span>·</span>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-2.5 py-0.5 text-[#00453D]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00453D] animate-pulse"></span>
              BUILT-IN
            </span>
          </div>

          <h1 className="font-heading text-2xl font-bold text-[#0B1C30]">
            Permissions
          </h1>

          <p className="font-body text-xs text-[#5D5E61] mt-0.5">
            System permissions catalog governing marketplace and administrative
            operations.
          </p>
        </div>

        {/* Refresh */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              fetchPermissions();

              if (onRefresh) {
                onRefresh();
              }
            }}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E2E5] bg-white px-3 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF] transition-colors disabled:opacity-50"
          >
            <span className={loading ? "animate-spin" : ""}>🔄</span>
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="p-3.5 rounded-xl border border-[#F8B4B4] bg-[#FDF2F2] text-[#BA1A1A] text-xs font-medium flex items-center justify-between gap-3">
          <span>{error}</span>

          <button
            type="button"
            onClick={fetchPermissions}
            className="font-bold hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* 2. SEARCH & FILTER BAR */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-[#E2E2E5] shadow-xs">
        <div className="relative flex-1 max-w-md">
          <SearchIcon
            width={15}
            height={15}
            className="absolute left-3.5 top-3 text-[#6F7976]"
          />

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search permissions by name, key, or description..."
            className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] pl-9 pr-3 py-2 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
          />
        </div>

        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="rounded-lg bg-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#CBD5E1]"
          >
            Clear Filter
          </button>
        )}
      </div>

      {/* 3. PERMISSIONS TABLE */}
      <div className="rounded-xl border border-[#E2E2E5] bg-[#FFFFFF] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-xs text-[#3F4946]">
            <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono text-[10px] border-b border-[#E2E2E5]">
              <tr>
                <th className="px-4 py-3.5">PERMISSION NAME</th>
                <th className="px-4 py-3.5">PERMISSION ID</th>
                <th className="px-4 py-3.5">DESCRIPTION</th>
                <th className="px-4 py-3.5">CREATED</th>
                <th className="px-4 py-3.5 text-right">ACTION</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#E2E2E5]">
              {/* Loading */}
              {loading && permissions.length === 0 && (
                <tr>
                  <td
                    colSpan="5"
                    className="px-4 py-12 text-center text-[#6F7976]"
                  >
                    <div className="flex flex-col items-center justify-center gap-2">
                      <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#00453D] border-t-transparent"></span>

                      <span className="font-semibold text-xs text-[#0B1C30]">
                        Loading built-in permissions...
                      </span>
                    </div>
                  </td>
                </tr>
              )}

              {/* Empty */}
              {!loading && permissions.length === 0 && (
                <tr>
                  <td
                    colSpan="5"
                    className="px-4 py-12 text-center text-[#6F7976] font-body space-y-2"
                  >
                    <LockIcon
                      width={28}
                      height={28}
                      className="mx-auto text-[#6F7976]"
                    />

                    <p className="font-bold text-sm text-[#0B1C30]">
                      No permissions found
                    </p>

                    <p className="text-xs text-[#5D5E61]">
                      No built-in permissions are currently available.
                    </p>
                  </td>
                </tr>
              )}

              {/* Filter returned no results */}
              {!loading &&
                permissions.length > 0 &&
                paginatedPerms.length === 0 && (
                  <tr>
                    <td
                      colSpan="5"
                      className="px-4 py-12 text-center text-[#6F7976] font-body space-y-2"
                    >
                      <SearchIcon
                        width={28}
                        height={28}
                        className="mx-auto text-[#6F7976]"
                      />

                      <p className="font-bold text-sm text-[#0B1C30]">
                        No matching permissions
                      </p>

                      <p className="text-xs text-[#5D5E61]">
                        Try a different search term.
                      </p>
                    </td>
                  </tr>
                )}

              {/* Permission rows */}
              {paginatedPerms.map((permission) => {
                const isSelected =
                  selectedPermission?.id === permission.id;

                return (
                  <tr
                    key={permission.id}
                    onClick={() => setSelectedPermission(permission)}
                    className={`hover:bg-[#F0F5FA] cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[#EBF7F5]/80 font-medium border-l-4 border-l-[#00453D]"
                        : ""
                    }`}
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-[#EBF7F5] text-[#00453D] flex items-center justify-center font-bold text-xs shrink-0">
                          🔑
                        </div>

                        <span className="font-bold text-[#0B1C30] text-xs">
                          {permission.name}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-4 font-mono font-bold text-xs text-[#00453D]">
                      #{shortId(permission.id, 12)}
                    </td>

                    <td className="px-4 py-4 max-w-md text-[#5D5E61] truncate">
                      {permission.description || "—"}
                    </td>

                    <td className="px-4 py-4 font-body text-xs text-[#5D5E61]">
                      {formatDate(permission.created_at)}
                    </td>

                    <td className="px-4 py-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPermission(permission);
                        }}
                        className="font-mono text-xs font-bold text-[#00453D] hover:underline"
                      >
                        {isSelected ? "VIEWING" : "INSPECT →"}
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
              {firstRecord}–{lastRecord}
            </strong>{" "}
            of{" "}
            <strong className="text-[#0B1C30]">
              {totalRecords}
            </strong>{" "}
            permissions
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
                onClick={() =>
                  setCurrentPage((page) => Math.max(1, page - 1))
                }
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
                onClick={() =>
                  setCurrentPage((page) =>
                    Math.min(totalPages, page + 1)
                  )
                }
                className="px-2.5 py-1 rounded border border-[#E2E2E5] text-[#5D5E61] hover:bg-[#F8F9FF] disabled:opacity-40"
              >
                ›
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4. SELECTED PERMISSION DETAIL */}
      {selectedPermission && (
        <div className="rounded-xl border border-[#00453D]/30 bg-white p-6 shadow-md space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-[#00453D] text-white flex items-center justify-center text-lg">
                🔑
              </div>

              <div>
                <h3 className="font-heading text-base font-bold text-[#0B1C30]">
                  {selectedPermission.name}
                </h3>

                <span className="font-mono text-xs font-bold text-[#00453D]">
                  #{selectedPermission.id}
                </span>
              </div>
            </div>

            {onNavigateRoles && (
              <button
                type="button"
                onClick={onNavigateRoles}
                className="font-mono text-xs font-bold text-[#00453D] hover:underline"
              >
                Manage Roles Matrix →
              </button>
            )}
          </div>

          <p className="font-body text-xs text-[#5D5E61] leading-relaxed">
            {selectedPermission.description ||
              "No description provided for this permission."}
          </p>

          <div className="flex items-center gap-2 pt-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-2.5 py-1 text-[10px] font-bold font-mono text-[#00453D] uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00453D]" />
              Built-in Permission
            </span>

            <span className="text-[10px] text-[#6F7976]">
              Permissions are managed through roles.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}