import client from "./client";

export const getWallet = () => {
  return client.get("/wallet");
};

export const getActiveHolds = () => {
  return client.get("/wallet/holds");
};

export const getTransactions = (limit = 20, offset = 0) => {
  return client.get("/wallet/transactions", {
    params: {
      limit,
      offset,
    },
  });
};
