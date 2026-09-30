import React, { useState, useEffect, useCallback } from "react";
import { formatDate, shortId } from "../../utils/formatters";
import {
  getAdminRoles,
  createAdminRole,
  getAdminPermissions,
  assignPermissionToRole,
  removePermissionFromRole,
} from "../../api/admin";
import {
  ShieldCheckIcon,
  SearchIcon,
  LockIcon,
  UserIcon,
} from "../ui/icons";

export default function AdminRolesView({ users = [], onRefresh }) {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionMsg, setActionMsg] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState(null);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createRoleForm, setCreateRoleForm] = useState({
    name: "",
    description: "",
  });

  const [showAssignPermModal, setShowAssignPermModal] = useState(false);
  const [selectedPermToAssign, setSelectedPermToAssign] = useState("");

  const [submittingMutation, setSubmittingMutation] = useState(false);

  // ============================================================
  // FETCH ROLES & BUILT-IN PERMISSIONS
  // ============================================================

  const fetchRolesData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [rolesRes, permsRes] = await Promise.allSettled([
        getAdminRoles(),
        getAdminPermissions(),
      ]);

      // Roles
      if (
        rolesRes.status === "fulfilled" &&
        Array.isArray(rolesRes.value.data)
      ) {
        setRoles(rolesRes.value.data);
      } else if (
        rolesRes.status === "fulfilled" &&
        Array.isArray(rolesRes.value.data?.roles)
      ) {
        setRoles(rolesRes.value.data.roles);
      } else {
        setRoles([]);
      }

      // Built-in permissions
      if (
        permsRes.status === "fulfilled" &&
        Array.isArray(permsRes.value.data)
      ) {
        setPermissions(permsRes.value.data);
      } else if (
        permsRes.status === "fulfilled" &&
        Array.isArray(permsRes.value.data?.permissions)
      ) {
        setPermissions(permsRes.value.data.permissions);
      } else {
        setPermissions([]);
      }

      if (
        rolesRes.status === "rejected" ||
        permsRes.status === "rejected"
      ) {
        setError("Failed to load complete access control data.");
      }
    } catch (err) {
      console.error("Failed to load roles/permissions:", err);
      setError("Failed to load access control roles from backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRolesData();
  }, [fetchRolesData]);

  // ============================================================
  // KEEP SELECTED ROLE SYNCED
  // ============================================================

  useEffect(() => {
    if (roles.length === 0) {
      setSelectedRole(null);
      return;
    }

    if (!selectedRole) {
      setSelectedRole(roles[0]);
      return;
    }

    const found = roles.find((role) => role.id === selectedRole.id);

    if (found) {
      setSelectedRole(found);
    } else {
      setSelectedRole(roles[0]);
    }
  }, [roles]);

  // ============================================================
  // ROLE PERMISSION HELPERS
  // ============================================================

  const getRolePermissionIds = (role) => {
    if (!role) {
      return [];
    }

    // Supports:
    // permissions: [{ id, name, description }]
    // permissions: ["permission-id"]
    // permission_ids: ["permission-id"]

    if (Array.isArray(role.permission_ids)) {
      return role.permission_ids.map(String);
    }

    if (Array.isArray(role.permissions)) {
      return role.permissions
        .map((permission) => {
          if (typeof permission === "string") {
            return permission;
          }

          return permission?.id;
        })
        .filter(Boolean)
        .map(String);
    }

    return [];
  };

  const selectedRolePermissionIds = getRolePermissionIds(selectedRole);

  const isPermissionAssigned = (permissionId) => {
    return selectedRolePermissionIds.includes(String(permissionId));
  };

  const assignedPermissions = permissions.filter((permission) =>
    selectedRolePermissionIds.includes(String(permission.id))
  );

  const availablePermissions = permissions.filter(
    (permission) =>
      !selectedRolePermissionIds.includes(String(permission.id))
  );

  // ============================================================
  // CREATE ROLE
  // ============================================================

  const handleCreateRole = async (e) => {
    e.preventDefault();

    if (!createRoleForm.name.trim()) {
      return;
    }

    setSubmittingMutation(true);
    setActionMsg(null);

    try {
      await createAdminRole({
        name: createRoleForm.name.trim(),
        description: createRoleForm.description.trim(),
      });

      setActionMsg({
        type: "success",
        text: `Role "${createRoleForm.name.trim()}" created successfully.`,
      });

      setShowCreateModal(false);

      setCreateRoleForm({
        name: "",
        description: "",
      });

      await fetchRolesData();

      if (onRefresh) {
        onRefresh();
      }
    } catch (err) {
      setActionMsg({
        type: "error",
        text:
          err?.response?.data?.error ||
          "Failed to create role.",
      });
    } finally {
      setSubmittingMutation(false);
    }
  };

  // ============================================================
  // ASSIGN PERMISSION
  // ============================================================

  const handleAssignPerm = async (e) => {
    e.preventDefault();

    if (!selectedRole?.id || !selectedPermToAssign) {
      return;
    }

    if (isPermissionAssigned(selectedPermToAssign)) {
      setActionMsg({
        type: "error",
        text: "This permission is already assigned to the role.",
      });

      return;
    }

    setSubmittingMutation(true);
    setActionMsg(null);

    try {
      await assignPermissionToRole(
        selectedRole.id,
        selectedPermToAssign
      );

      const permission = permissions.find(
        (item) => String(item.id) === String(selectedPermToAssign)
      );

      setActionMsg({
        type: "success",
        text: `${permission?.name || "Permission"} assigned successfully.`,
      });

      setShowAssignPermModal(false);
      setSelectedPermToAssign("");

      await fetchRolesData();

      if (onRefresh) {
        onRefresh();
      }
    } catch (err) {
      setActionMsg({
        type: "error",
        text:
          err?.response?.data?.error ||
          "Failed to assign permission to role.",
      });
    } finally {
      setSubmittingMutation(false);
    }
  };

  // ============================================================
  // REMOVE PERMISSION
  // ============================================================

  const handleRemovePerm = async (permission) => {
    if (!selectedRole?.id || !permission?.id) {
      return;
    }

    const confirmed = window.confirm(
      `Remove "${permission.name}" from the "${selectedRole.name}" role?`
    );

    if (!confirmed) {
      return;
    }

    setSubmittingMutation(true);
    setActionMsg(null);

    try {
      await removePermissionFromRole(
        selectedRole.id,
        permission.id
      );

      setActionMsg({
        type: "success",
        text: `${permission.name} removed from the role.`,
      });

      await fetchRolesData();

      if (onRefresh) {
        onRefresh();
      }
    } catch (err) {
      setActionMsg({
        type: "error",
        text:
          err?.response?.data?.error ||
          "Failed to remove permission from role.",
      });
    } finally {
      setSubmittingMutation(false);
    }
  };

  // ============================================================
  // FILTER ROLES
  // ============================================================

  const filteredRoles = roles.filter((role) => {
    const query = searchQuery.toLowerCase().trim();

    return (
      !query ||
      (role.name || "").toLowerCase().includes(query) ||
      (role.id || "").toLowerCase().includes(query) ||
      (role.description || "").toLowerCase().includes(query)
    );
  });

  return (
    <div className="space-y-6 font-body text-xs text-[#3F4946]">
      {/* ======================================================
          PAGE HEADER
      ====================================================== */}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider mb-1">
            <span>ACCESS CONTROL</span>

            <span>·</span>

            <span className="text-[#00453D]">
              ROLES
            </span>

            <span>·</span>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF7F5] border border-[#C6E4DF] px-2.5 py-0.5 text-[#00453D]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00453D] animate-pulse" />
              RBAC ENGINE
            </span>
          </div>

          <h1 className="font-heading text-2xl font-bold text-[#0B1C30]">
            Roles
          </h1>

          <p className="font-body text-xs text-[#5D5E61] mt-0.5">
            Manage administrative roles and assign built-in
            permission scopes.
          </p>
        </div>

        {/* ACTIONS */}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchRolesData}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E2E5] bg-white px-3 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF] transition-colors disabled:opacity-50"
          >
            <span className={loading ? "animate-spin" : ""}>
              🔄
            </span>

            <span>
              {loading ? "Refreshing..." : "Refresh"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs"
          >
            <span>➕</span>
            <span>Create Role</span>
          </button>
        </div>
      </div>

      {/* ======================================================
          ERROR
      ====================================================== */}

      {error && (
        <div className="p-3.5 rounded-xl border border-[#F8B4B4] bg-[#FDF2F2] text-[#BA1A1A] text-xs font-medium flex items-center justify-between gap-3">
          <span>{error}</span>

          <button
            type="button"
            onClick={fetchRolesData}
            className="font-bold hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* ======================================================
          ACTION FEEDBACK
      ====================================================== */}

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

      {/* ======================================================
          KPI CARDS
      ====================================================== */}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* Roles */}

        <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">
              CONFIGURED ROLES
            </span>

            <ShieldCheckIcon
              width={14}
              height={14}
              className="text-[#00453D]"
            />
          </div>

          <div className="font-mono text-2xl font-extrabold text-[#0B1C30]">
            {roles.length}
          </div>

          <span className="block font-body text-[10px] text-[#5D5E61]">
            Active access tiers
          </span>
        </div>

        {/* Permissions */}

        <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">
              BUILT-IN PERMISSIONS
            </span>

            <LockIcon
              width={14}
              height={14}
              className="text-[#00453D]"
            />
          </div>

          <div className="font-mono text-2xl font-extrabold text-[#00453D]">
            {permissions.length}
          </div>

          <span className="block font-body text-[10px] text-[#5D5E61]">
            Immutable system grants
          </span>
        </div>

        {/* Users */}

        <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">
              PLATFORM USERS
            </span>

            <UserIcon
              width={14}
              height={14}
              className="text-[#1E40AF]"
            />
          </div>

          <div className="font-mono text-2xl font-extrabold text-[#0B1C30]">
            {users.length}
          </div>

          <span className="block font-body text-[10px] text-[#5D5E61]">
            Governed by access rules
          </span>
        </div>
      </div>

      {/* ======================================================
          ROLES TABLE
      ====================================================== */}

      <div className="rounded-xl border border-[#E2E2E5] bg-white shadow-xs overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 border-b border-[#E2E2E5] bg-white">
          <div className="flex items-center gap-2">
            <h3 className="font-heading font-bold text-sm text-[#0B1C30]">
              Configured Roles
            </h3>

            <span className="font-mono text-[10px] text-[#00453D] bg-[#EBF7F5] border border-[#C6E4DF] px-2 py-0.5 rounded-full font-bold">
              {filteredRoles.length} roles
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <SearchIcon
              width={14}
              height={14}
              className="absolute left-3 top-2.5 text-[#6F7976]"
            />

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter roles..."
              className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] pl-8 pr-3 py-1.5 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-xs text-[#3F4946]">
            <thead className="bg-[#F8F9FF] text-[#6F7976] uppercase tracking-wider font-mono text-[10px] border-b border-[#E2E2E5]">
              <tr>
                <th className="px-4 py-3.5">
                  ROLE NAME
                </th>

                <th className="px-4 py-3.5">
                  ROLE ID
                </th>

                <th className="px-4 py-3.5">
                  DESCRIPTION
                </th>

                <th className="px-4 py-3.5">
                  CREATED
                </th>

                <th className="px-4 py-3.5 text-right">
                  ACTION
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#E2E2E5]">
              {/* Loading */}

              {loading && roles.length === 0 && (
                <tr>
                  <td
                    colSpan="5"
                    className="px-4 py-12 text-center text-[#6F7976]"
                  >
                    <div className="flex flex-col items-center justify-center gap-2">
                      <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#00453D] border-t-transparent" />

                      <span className="font-semibold text-xs text-[#0B1C30]">
                        Loading roles from backend...
                      </span>
                    </div>
                  </td>
                </tr>
              )}

              {/* Empty */}

              {!loading && filteredRoles.length === 0 && (
                <tr>
                  <td
                    colSpan="5"
                    className="px-4 py-12 text-center text-[#6F7976]"
                  >
                    <ShieldCheckIcon
                      width={28}
                      height={28}
                      className="mx-auto text-[#6F7976]"
                    />

                    <p className="font-bold text-sm text-[#0B1C30] mt-2">
                      {searchQuery
                        ? "No matching roles"
                        : "No roles configured yet"}
                    </p>

                    <p className="text-xs text-[#5D5E61] mt-1">
                      {searchQuery
                        ? "Try a different search term."
                        : "Create a role to define a custom permission scope."}
                    </p>
                  </td>
                </tr>
              )}

              {/* Role rows */}

              {filteredRoles.map((role) => {
                const isSelected =
                  selectedRole?.id === role.id;

                return (
                  <tr
                    key={role.id}
                    onClick={() => setSelectedRole(role)}
                    className={`hover:bg-[#F0F5FA] cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[#EBF7F5]/80 font-medium border-l-4 border-l-[#00453D]"
                        : ""
                    }`}
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-[#EBF7F5] text-[#00453D] flex items-center justify-center font-bold text-xs shrink-0">
                          🏛️
                        </div>

                        <span className="font-bold text-[#0B1C30] text-xs">
                          {role.name}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-4 font-mono font-bold text-xs text-[#00453D]">
                      #{shortId(role.id, 12)}
                    </td>

                    <td className="px-4 py-4 max-w-md text-[#5D5E61] truncate">
                      {role.description || "—"}
                    </td>

                    <td className="px-4 py-4 font-body text-xs text-[#5D5E61]">
                      {formatDate(role.created_at)}
                    </td>

                    <td className="px-4 py-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRole(role);
                        }}
                        className="font-mono text-xs font-bold text-[#00453D] hover:underline"
                      >
                        {isSelected
                          ? "ACTIVE VIEW"
                          : "INSPECT →"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ======================================================
          SELECTED ROLE
      ====================================================== */}

      {selectedRole && (
        <div className="rounded-xl border border-[#00453D]/30 bg-white p-6 shadow-md space-y-6 animate-fadeIn">
          {/* Role header */}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E2E5] pb-5">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-[#00453D] text-white flex items-center justify-center text-xl shrink-0 shadow-xs">
                🏛️
              </div>

              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="font-heading text-lg font-bold text-[#0B1C30]">
                    {selectedRole.name}
                  </h3>

                  <span className="font-mono text-xs font-bold text-[#00453D]">
                    #{selectedRole.id}
                  </span>
                </div>

                <p className="font-body text-xs text-[#5D5E61] mt-1">
                  {selectedRole.description ||
                    "No description provided for this role."}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedPermToAssign("");
                setShowAssignPermModal(true);
              }}
              disabled={
                submittingMutation ||
                availablePermissions.length === 0
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-xs shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>➕</span>
              <span>Assign Permission</span>
            </button>
          </div>

          {/* Permission summary */}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-lg border border-[#C6E4DF] bg-[#EBF7F5] p-3">
              <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">
                ASSIGNED
              </span>

              <div className="font-mono text-xl font-extrabold text-[#00453D] mt-1">
                {assignedPermissions.length}
              </div>

              <span className="text-[10px] text-[#5D5E61]">
                Permissions granted to this role
              </span>
            </div>

            <div className="rounded-lg border border-[#E2E2E5] bg-[#F8F9FF] p-3">
              <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">
                AVAILABLE
              </span>

              <div className="font-mono text-xl font-extrabold text-[#0B1C30] mt-1">
                {availablePermissions.length}
              </div>

              <span className="text-[10px] text-[#5D5E61]">
                Built-in permissions not assigned
              </span>
            </div>

            <div className="rounded-lg border border-[#E2E2E5] bg-white p-3">
              <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">
                TOTAL CATALOG
              </span>

              <div className="font-mono text-xl font-extrabold text-[#0B1C30] mt-1">
                {permissions.length}
              </div>

              <span className="text-[10px] text-[#5D5E61]">
                Immutable system permissions
              </span>
            </div>
          </div>

          {/* Permission matrix */}

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="font-heading font-bold text-xs text-[#0B1C30]">
                  ROLE PERMISSION MATRIX
                </h4>

                <p className="text-[10px] text-[#6F7976] mt-1">
                  Built-in permissions can be assigned or revoked
                  from this role.
                </p>
              </div>

              <span className="font-mono text-[10px] text-[#6F7976]">
                {assignedPermissions.length} /{" "}
                {permissions.length} assigned
              </span>
            </div>

            {permissions.length === 0 ? (
              <div className="rounded-lg border border-[#E2E2E5] bg-[#F8F9FF] p-8 text-center">
                <LockIcon
                  width={28}
                  height={28}
                  className="mx-auto text-[#6F7976]"
                />

                <p className="font-bold text-sm text-[#0B1C30] mt-2">
                  No built-in permissions available
                </p>

                <p className="text-xs text-[#5D5E61] mt-1">
                  The permission catalog is empty.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {permissions.map((permission) => {
                  const assigned = isPermissionAssigned(
                    permission.id
                  );

                  return (
                    <div
                      key={permission.id}
                      className={`rounded-lg border p-3 transition-colors ${
                        assigned
                          ? "border-[#C6E4DF] bg-[#EBF7F5]"
                          : "border-[#E2E2E5] bg-[#F8F9FF]"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {/* Status checkbox */}

                        <div
                          className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center shrink-0 ${
                            assigned
                              ? "bg-[#00453D] border-[#00453D] text-white"
                              : "bg-white border-[#CBD5E1] text-transparent"
                          }`}
                        >
                          {assigned ? "✓" : ""}
                        </div>

                        {/* Permission info */}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-[#0B1C30] break-all">
                              {permission.name}
                            </span>

                            {assigned && (
                              <span className="shrink-0 font-mono text-[9px] font-bold text-[#00453D] uppercase">
                                Assigned
                              </span>
                            )}
                          </div>

                          <span className="font-mono text-[9px] text-[#00453D] block mt-0.5">
                            #{shortId(permission.id, 10)}
                          </span>

                          {permission.description && (
                            <p className="font-body text-[10px] text-[#5D5E61] mt-2 leading-relaxed">
                              {permission.description}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Permission action */}

                      <div className="pt-3 mt-3 border-t border-[#E2E2E5]">
                        {assigned ? (
                          <button
                            type="button"
                            disabled={submittingMutation}
                            onClick={() =>
                              handleRemovePerm(permission)
                            }
                            className="w-full rounded-md border border-[#F8B4B4] bg-white px-3 py-1.5 font-mono text-[10px] font-bold text-[#BA1A1A] hover:bg-[#FDF2F2] transition-colors disabled:opacity-50"
                          >
                            Revoke Permission
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={submittingMutation}
                            onClick={() => {
                              setSelectedPermToAssign(
                                permission.id
                              );
                              setShowAssignPermModal(true);
                            }}
                            className="w-full rounded-md border border-[#C6E4DF] bg-white px-3 py-1.5 font-mono text-[10px] font-bold text-[#00453D] hover:bg-[#EBF7F5] transition-colors disabled:opacity-50"
                          >
                            Assign Permission
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================
          CREATE ROLE MODAL
      ====================================================== */}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs font-body">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E2E5]">
            <div className="flex items-center gap-2 text-[#00453D]">
              <ShieldCheckIcon
                width={20}
                height={20}
              />

              <h3 className="font-heading font-bold text-base text-[#0B1C30]">
                Create New Role
              </h3>
            </div>

            <form
              onSubmit={handleCreateRole}
              className="space-y-4"
            >
              <div>
                <label className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase mb-1">
                  Role Name
                </label>

                <input
                  required
                  type="text"
                  value={createRoleForm.name}
                  onChange={(e) =>
                    setCreateRoleForm({
                      ...createRoleForm,
                      name: e.target.value,
                    })
                  }
                  placeholder="e.g. Finance Auditor"
                  className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] p-2.5 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase mb-1">
                  Description
                </label>

                <textarea
                  rows={3}
                  value={createRoleForm.description}
                  onChange={(e) =>
                    setCreateRoleForm({
                      ...createRoleForm,
                      description: e.target.value,
                    })
                  }
                  placeholder="Describe duties and authorization scope for this role..."
                  className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] p-2.5 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E2E2E5]">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    setCreateRoleForm({
                      name: "",
                      description: "",
                    });
                  }}
                  className="rounded-lg border border-[#E2E2E5] bg-white px-4 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF]"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    submittingMutation ||
                    !createRoleForm.name.trim()
                  }
                  className="rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors disabled:opacity-50"
                >
                  {submittingMutation
                    ? "Creating..."
                    : "Create Role"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================
          ASSIGN PERMISSION MODAL
      ====================================================== */}

      {showAssignPermModal && selectedRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs font-body">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E2E5]">
            <div className="flex items-center gap-2 text-[#00453D]">
              <LockIcon
                width={20}
                height={20}
              />

              <h3 className="font-heading font-bold text-base text-[#0B1C30]">
                Assign Permission
              </h3>
            </div>

            <div className="rounded-lg bg-[#F8F9FF] border border-[#E2E2E5] p-3">
              <span className="font-mono text-[9px] font-bold text-[#6F7976] uppercase">
                TARGET ROLE
              </span>

              <p className="font-bold text-xs text-[#0B1C30] mt-1">
                {selectedRole.name}
              </p>
            </div>

            {availablePermissions.length === 0 ? (
              <div className="rounded-lg border border-[#C6E4DF] bg-[#EBF7F5] p-4">
                <p className="font-bold text-xs text-[#00453D]">
                  All built-in permissions are assigned.
                </p>

                <p className="text-[10px] text-[#5D5E61] mt-1">
                  There are no additional permissions available
                  for this role.
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleAssignPerm}
                className="space-y-4"
              >
                <div>
                  <label className="block font-mono text-[10px] font-bold text-[#6F7976] uppercase mb-1">
                    Select Permission
                  </label>

                  <select
                    required
                    value={selectedPermToAssign}
                    onChange={(e) =>
                      setSelectedPermToAssign(
                        e.target.value
                      )
                    }
                    className="w-full rounded-lg border border-[#E2E2E5] bg-[#F0F5FA] p-2.5 text-xs text-[#0B1C30] focus:outline-none focus:border-[#00453D]"
                  >
                    <option value="">
                      -- Choose Permission --
                    </option>

                    {availablePermissions.map((permission) => (
                      <option
                        key={permission.id}
                        value={permission.id}
                      >
                        {permission.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E2E2E5]">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAssignPermModal(false);
                      setSelectedPermToAssign("");
                    }}
                    className="rounded-lg border border-[#E2E2E5] bg-white px-4 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF]"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={
                      submittingMutation ||
                      !selectedPermToAssign
                    }
                    className="rounded-lg bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors disabled:opacity-50"
                  >
                    {submittingMutation
                      ? "Assigning..."
                      : "Assign Permission"}
                  </button>
                </div>
              </form>
            )}

            {availablePermissions.length === 0 && (
              <div className="flex justify-end pt-2 border-t border-[#E2E2E5]">
                <button
                  type="button"
                  onClick={() => {
                    setShowAssignPermModal(false);
                    setSelectedPermToAssign("");
                  }}
                  className="rounded-lg border border-[#E2E2E5] bg-white px-4 py-2 text-xs font-semibold text-[#0B1C30] hover:bg-[#F8F9FF]"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}