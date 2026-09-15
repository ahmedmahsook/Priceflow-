import { createContext, useState, useEffect } from "react";
import * as authApi from "../api/auth";
import client from "../api/client";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = async () => {
    try {
      const res = await client.get("/auth/me");
      if (res.data && res.data.user_id) {
        setUser({
          id: res.data.user_id,
          email: res.data.user_id ? `user_${res.data.user_id.slice(0, 6)}@priceflow.io` : "User",
          role: res.data.is_admin ? "ADMIN" : "USER",
          is_admin: Boolean(res.data.is_admin),
        });
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMe();
  }, []);

  const login = async (email, password) => {
    const res = await authApi.login(email, password);
    await fetchMe();
    return res;
  };

  const signup = async (email, password) => {
    return authApi.signup(email, password);
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore logout network errors
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout, fetchMe }}>
      {children}
    </AuthContext.Provider>
  );
}