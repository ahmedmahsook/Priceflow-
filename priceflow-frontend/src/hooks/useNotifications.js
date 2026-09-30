import { useContext } from "react";
import { NotificationContext } from "../context/NotificationContext";

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    return {
      notifications: [],
      unreadCount: 0,
      loading: false,
      error: null,
      toasts: [],
      addToast: () => {},
      removeToast: () => {},
      showToast: () => {},
      fetchNotifications: async () => [],
      fetchUnreadCount: async () => 0,
      markAsRead: async () => {},
      markAllAsRead: async () => {},
      refreshNotifications: async () => {},
    };
  }
  return context;
}
