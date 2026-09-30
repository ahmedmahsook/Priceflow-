import client from "./client";

/**
 * ============================================================
 * ADMIN USERS & RBAC USER MANAGEMENT
 * ============================================================
 */
export const getAdminUsers = () => {
  return client.get("/admin/users");
};

export const assignRoleToUser = (userId, roleId) => {
  return client.post(`/admin/users/${userId}/roles`, {
    role_id: roleId,
  });
};

export const removeRoleFromUser = (userId, roleId) => {
  return client.delete(`/admin/users/${userId}/roles/${roleId}`);
};

export const assignPermissionToUser = (userId, permissionId) => {
  return client.post(`/admin/users/${userId}/permissions`, {
    permission_id: permissionId,
  });
};

export const removePermissionFromUser = (userId, permissionId) => {
  return client.delete(`/admin/users/${userId}/permissions/${permissionId}`);
};

export const getUserPermissions = (userId) => {
  return client.get(`/admin/users/${userId}/permissions`);
};

/**
 * ============================================================
 * ADMIN AUCTIONS
 * ============================================================
 */
export const getAdminAuctions = () => {
  return client.get("/admin/auctions");
};

export const getAdminAuction = (auctionId) => {
  return client.get(`/admin/auctions/${auctionId}`);
};

export const getAdminAuctionBids = (auctionId) => {
  return client.get(`/admin/auctions/${auctionId}/bids`);
};

export const getAdminAuctionTimeline = (auctionId) => {
  return client.get(`/admin/auctions/${auctionId}/timeline`);
};

export const getAdminAuctionOrder = (auctionId) => {
  return client.get(`/admin/auctions/${auctionId}/order`);
};

export const getAdminAuctionEscrow = (auctionId) => {
  return client.get(`/admin/auctions/${auctionId}/escrow`);
};

export const cancelAdminAuction = (auctionId) => {
  return client.post(`/admin/auctions/${auctionId}/cancel`);
};

/**
 * ============================================================
 * ADMIN ORDERS
 * ============================================================
 */
export const getAdminOrders = () => {
  return client.get("/admin/orders");
};

export const getAdminOrder = (orderId) => {
  return client.get(`/admin/orders/${orderId}`);
};

export const getAdminOrderDispute = (orderId) => {
  return client.get(`/admin/orders/${orderId}/dispute`);
};

/**
 * ============================================================
 * ADMIN ESCROW
 * ============================================================
 */
export const getAdminEscrows = () => {
  return client.get("/admin/escrows");
};

export const getAdminEscrowByAuction = (auctionId) => {
  return client.get(`/admin/auctions/${auctionId}/escrow`);
};

/**
 * ============================================================
 * ADMIN DISPUTES
 * ============================================================
 */
export const getAdminDisputes = () => {
  return client.get("/admin/disputes");
};

export const getAdminDispute = (disputeId) => {
  return client.get(`/admin/disputes/${disputeId}`);
};

export const updateAdminDisputeStatus = (disputeId, status) => {
  return client.patch(`/admin/disputes/${disputeId}/status`, {
    status,
  });
};

export const resolveAdminDispute = (disputeId, { status, resolution }) => {
  return client.post(`/admin/disputes/${disputeId}/resolve`, {
    status,
    resolution,
  });
};

/**
 * ============================================================
 * ADMIN WALLET & PLATFORM TRANSACTIONS
 * ============================================================
 */
export const getAdminPlatformWallet = () => {
  return client.get("/admin/wallet");
};

export const getAdminPlatformTransactions = () => {
  return client.get("/admin/wallet/transactions");
};

/**
 * ============================================================
 * ADMIN ROLES
 * ============================================================
 */
export const getAdminRoles = () => {
  return client.get("/admin/roles");
};

export const createAdminRole = ({ name, description }) => {
  return client.post("/admin/roles", {
    name,
    description,
  });
};

export const assignPermissionToRole = (roleId, permissionId) => {
  return client.post(`/admin/roles/${roleId}/permissions`, {
    permission_id: permissionId,
  });
};

export const removePermissionFromRole = (roleId, permissionId) => {
  return client.delete(`/admin/roles/${roleId}/permissions/${permissionId}`);
};

/**
 * ============================================================
 * ADMIN PERMISSIONS
 * ============================================================
 */
export const getAdminPermissions = () => {
  return client.get("/admin/permissions");
};



/**
 * ============================================================
 * ADMIN FINANCIAL ANALYTICS
 * ============================================================
 */
export const getAdminFinancialAnalytics = () => {
  return client.get("/admin/analytics/financial");
};
