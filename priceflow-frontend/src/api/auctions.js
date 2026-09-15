import client from "./client";

export const getAuctions = () => {
  return client.get("/auctions");
};

export const getAuction = (auctionId) => {
  return client.get(`/auctions/${auctionId}`);
};

export const getUpcomingAuctions = () => {
  return client.get("/auctions/upcoming");
};

export const getTopBid = (auctionId) => {
  return client.get(`/auctions/${auctionId}/bids/top`);
};

export const getAuctionResult = (auctionId) => {
  return client.get(`/auctions/${auctionId}/result`);
};

export const createAuction = (auctionData) => {
  return client.post("/auctions", auctionData);
};

export const placeBid = (auctionId, amount) => {
  return client.post(`/auctions/${auctionId}/bids`, {
    price: Number(amount),
  });
};

export const cancelBid = (auctionId, bidId) => {
  return client.delete(`/auctions/${auctionId}/bids/${bidId}`);
};

export const getMatches = () => {
  return client.get("/matches");
};

export const getMatch = (matchId) => {
  return client.get(`/matches/${matchId}`);
};

export const getAdminUsers = () => {
  return client.get("/admin/users");
};

export const getAdminAuctions = () => {
  return client.get("/admin/auctions");
};

export const cancelAdminAuction = (auctionId) => {
  return client.post(`/admin/auctions/${auctionId}/cancel`);
};