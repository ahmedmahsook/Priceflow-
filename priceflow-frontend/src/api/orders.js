import client from "./client";

export const getOrders = () => {
  return client.get("/orders");
};

export const getOrder = (orderId) => {
  return client.get(`/orders/${orderId}`);
};

export const getOrderByAuction = (auctionId) => {
  return client.get(`/auctions/${auctionId}/order`);
};

export const getEscrowByAuction = (auctionId) => {
  return client.get(`/auctions/${auctionId}/escrow`);
};

export const confirmOrder = (orderId, shippingAddress) => {
  return client.post(`/orders/${orderId}/confirm-order`, {
    shipping_address: shippingAddress,
  });
};

export const markShipped = (orderId, { carrier, tracking_number }) => {
  return client.patch(`/orders/${orderId}/ship`, {
    carrier,
    tracking_number,
  });
};

export const markDelivered = (orderId) => {
  return client.patch(`/orders/${orderId}/deliver`);
};

export const confirmReceipt = (orderId) => {
  return client.post(`/orders/${orderId}/confirm`);
};

export const createDispute = (orderId, { reason, description }) => {
  return client.post(`/orders/${orderId}/dispute`, {
    reason,
    description,
  });
};

export {
  getAdminOrders,
  getAdminOrder,
  getAdminOrderDispute,
} from "./admin";