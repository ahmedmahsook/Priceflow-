import client from "./client";

export const signup = (email, password, extraData = {}) => {
  return client.post("/auth/signup", { email, password, ...extraData });
};

export const login = (email, password) => {
  return client.post("/auth/login", { email, password });
};

export const logout = () => {
  return client.post("/auth/logout");
};

export const refresh = () => {
  return client.post("/auth/refresh");
};

export const me = () => {
  return client.get("/auth/me");
};