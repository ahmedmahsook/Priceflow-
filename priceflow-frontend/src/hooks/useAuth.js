import { useContext } from "react";

import { AuthContext } from "../context/AuthContext";

export function useAuth() {
  const auth = useContext(AuthContext);

  const hasPermission = (permission) => {
    if (!permission) {
      return false;
    }

    return auth?.permissions?.includes(permission) || false;
  };

  return {
    ...auth,
    hasPermission,
  };
}