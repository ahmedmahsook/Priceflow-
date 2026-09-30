
import { createContext, useContext, useState, useEffect } from "react";

import * as authApi from "../api/auth";

import client from "../api/client";

export const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Used when an admin explicitly needs to refresh
  // another user's permissions from the admin API.
  const refreshPermissions = async (userId) => {
    if (!userId) {
      setPermissions([]);
      return;
    }

    try {
      const res = await client.get(
        `/admin/users/${userId}/permissions`
      );

      // Backend returns the permissions array directly.
      // Also support { permissions: [...] } for compatibility.
      const permissionList = Array.isArray(res.data)
        ? res.data
        : res.data?.permissions || [];

      setPermissions(
        permissionList
          .map((permission) =>
            typeof permission === "string"
              ? permission
              : permission?.name
          )
          .filter(Boolean)
      );
    } catch {
      setPermissions([]);
    }
  };

  const fetchMe = async () => {
    try {
      const res = await client.get("/auth/me");

      if (res.data && res.data.user_id) {
        const currentUser = {
          id: res.data.user_id,
          name: res.data.name || res.data.full_name || null,
          username: res.data.username || null,
          email:
            res.data.email ||
            res.data.username ||
            res.data.user_id,
          role: res.data.is_admin ? "ADMIN" : "USER",
          is_admin: Boolean(res.data.is_admin),
        };

        setUser(currentUser);

        // IMPORTANT:
        // /auth/me now returns the current user's permissions.
        // We must NOT call /admin/users/:id/permissions here,
        // because that endpoint is protected by admin RBAC.
        const permissionList = Array.isArray(res.data.permissions)
          ? res.data.permissions
          : [];

        const mappedPermissions = permissionList
          .map((permission) =>
            typeof permission === "string"
              ? permission
              : permission?.name
          )
          .filter(Boolean);

        setPermissions(mappedPermissions);
        return currentUser;
      } else {
        setUser(null);
        setPermissions([]);
        return null;
      }
    } catch {
      setUser(null);
      setPermissions([]);
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMe();
  }, []);

  const login = async (email, password) => {
    await authApi.login(email, password);

    const currentUser = await fetchMe();

    return currentUser;
  };

  const signup = async (email, password, extraData = {}) => {
    return authApi.signup(email, password, extraData);
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore logout network errors
    }

    setUser(null);
    setPermissions([]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        loading,
        login,
        signup,
        logout,
        fetchMe,
        refreshPermissions,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
