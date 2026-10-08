import React, {
  createContext,
  useState,
  useEffect,
  useCallback,
  useContext,
  useRef,
} from "react";
import * as notificationApi from "../api/notifications";
import { AuthContext } from "./AuthContext";

export const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const auth = useContext(AuthContext);
  const user = auth?.user;

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [toasts, setToasts] = useState([]);

  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const recentEventsRef = useRef(new Set());

  // Toast handlers
  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((toast) => {
    const id = toast.id || `toast-${Date.now()}-${Math.random()}`;
    const newToast = { ...toast, id };

    setToasts((prev) => [...prev.slice(-4), newToast]);

    return id;
  }, []);

  const showToast = useCallback(
    ({ type, title, message, actionLabel, actionLink, duration }) => {
      return addToast({
        type,
        title,
        message,
        actionLabel,
        actionLink,
        duration,
      });
    },
    [addToast]
  );

  const fetchUnreadCount = useCallback(async () => {
    if (!user) {
      setUnreadCount(0);
      return 0;
    }

    try {
      const res = await notificationApi.getUnreadCount();

      const count =
        typeof res.data === "number"
          ? res.data
          : res.data?.unread_count ?? res.data?.count ?? 0;

      setUnreadCount(count);

      return count;
    } catch {
      // Don't overwrite state with errors during background count fetch
      return 0;
    }
  }, [user]);

  const fetchNotifications = useCallback(
    async (params = {}) => {
      if (!user) {
        setNotifications([]);
        setUnreadCount(0);
        return [];
      }

      setLoading(true);
      setError(null);

      try {
        const res = await notificationApi.getNotifications(params);

        const list = Array.isArray(res.data)
          ? res.data
          : res.data?.notifications || [];

        setNotifications(list);

        // Recalculate or update unread count if available
        const unreadItems = list.filter((n) => !n.is_read).length;

        if (typeof res.data?.unread_count === "number") {
          setUnreadCount(res.data.unread_count);
        } else if (!params.limit || params.limit >= list.length) {
          setUnreadCount(unreadItems);
        }

        return list;
      } catch (err) {
        const msg =
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Failed to load notifications.";

        setError(msg);

        return [];
      } finally {
        setLoading(false);
      }
    },
    [user]
  );

  const markAsRead = useCallback(
    async (notificationId) => {
      if (!notificationId) return;

      // Optimistic update
      const prevNotifications = [...notifications];
      const prevCount = unreadCount;

      let wasUnread = false;

      setNotifications((prev) =>
        prev.map((item) => {
          const itemId = item.notification_id || item.id;

          if (itemId === notificationId) {
            if (!item.is_read) wasUnread = true;

            return { ...item, is_read: true };
          }

          return item;
        })
      );

      if (wasUnread) {
        setUnreadCount((c) => Math.max(0, c - 1));
      }

      try {
        await notificationApi.markNotificationRead(notificationId);
      } catch {
        // Revert on failure
        setNotifications(prevNotifications);
        setUnreadCount(prevCount);

        throw new Error("Failed to mark notification as read.");
      }
    },
    [notifications, unreadCount]
  );

  const markAllAsRead = useCallback(async () => {
    // Optimistic update
    const prevNotifications = [...notifications];
    const prevCount = unreadCount;

    setNotifications((prev) =>
      prev.map((item) => ({ ...item, is_read: true }))
    );

    setUnreadCount(0);

    try {
      await notificationApi.markAllNotificationsRead();
    } catch {
      // Revert on failure
      setNotifications(prevNotifications);
      setUnreadCount(prevCount);

      throw new Error("Failed to mark all notifications as read.");
    }
  }, [notifications, unreadCount]);

  const refreshNotifications = useCallback(async () => {
    await Promise.allSettled([
      fetchUnreadCount(),
      fetchNotifications(),
    ]);
  }, [fetchUnreadCount, fetchNotifications]);

  // Handle incoming real-time notification events
  const handleRealtimeEvent = useCallback(
    (data) => {
      if (!data || !data.type || !user) return;

      const currentUserId = String(user.id || user.user_id || "");

      // Ensure notification is targeted to the current authenticated user
      if (data.user_id && String(data.user_id) !== currentUserId) {
        return;
      }

      // If OUTBID event with bidder_id, verify recipient
      if (data.type === "OUTBID") {
        const bidderId = data.bid?.bidder_id || data.user_id;

        if (bidderId && String(bidderId) !== currentUserId) {
          return;
        }
      }

      // Deduplication check: prevent duplicate toast for the exact same event received within 5 seconds
      const dedupeKey = `${data.type}-${data.reference_id || data.auction_id || ""}-${
        data.bid?.id || data.message || ""
      }`;

      if (recentEventsRef.current.has(dedupeKey)) {
        return;
      }

      recentEventsRef.current.add(dedupeKey);

      setTimeout(() => {
        recentEventsRef.current.delete(dedupeKey);
      }, 5000);

      let toastConfig = null;
      const t = (data.type || "").toUpperCase();

      if (t === "OUTBID") {
        const auctionId =
          data.reference_id || data.auction_id || data.bid?.auction_id;

        toastConfig = {
          type: "OUTBID",
          title: data.title || "You've been outbid",
          message:
            data.message ||
            (data.bid?.amount
              ? `Your bid has been outbid. The new top bid is ₹${data.bid.amount}.`
              : "Someone placed a higher bid on this auction."),
          actionLabel: "View Auction",
          actionLink: auctionId ? `/auctions/${auctionId}` : "/auctions",
        };
      } else if (t === "AUCTION_WON") {
        const orderId =
          data.order_id ||
          (data.reference_type === "ORDER" ? data.reference_id : null);

        const auctionId =
          data.reference_type === "AUCTION"
            ? data.reference_id
            : data.auction_id;

        toastConfig = {
          type: "AUCTION_WON",
          title: data.title || "You won the auction!",
          message:
            data.message || "Congratulations! You won this auction.",
          actionLabel: orderId
            ? "View Order"
            : auctionId
            ? "View Auction"
            : "View Order",
          actionLink: orderId
            ? `/orders/${orderId}`
            : auctionId
            ? `/auctions/${auctionId}`
            : "/orders",
        };
      } else if (
        t === "ORDER_STATUS" ||
        t === "ORDER_CONFIRMED" ||
        t === "ORDER_SHIPPED" ||
        t === "ORDER_DELIVERED" ||
        t === "ORDER_COMPLETED"
      ) {
        const orderId = data.reference_id || data.order_id;

        toastConfig = {
          type: "ORDER_STATUS",
          title: data.title || "Order update",
          message:
            data.message || "Your order status has been updated.",
          actionLabel: orderId ? "View Order" : null,
          actionLink: orderId ? `/orders/${orderId}` : "/orders",
        };
      } else if (t === "REFUND" || t === "ORDER_REFUNDED") {
        const orderId = data.reference_id || data.order_id;

        toastConfig = {
          type: "REFUND",
          title: data.title || "Order refunded",
          message: data.message || "The order has been refunded.",
          actionLabel: orderId ? "View Order" : null,
          actionLink: orderId ? `/orders/${orderId}` : "/orders",
        };
      } else if (t === "DISPUTE_RESOLVED") {
        const orderId = data.reference_id || data.order_id;

        toastConfig = {
          type: "DISPUTE_RESOLVED",
          title: data.title || "Dispute resolved",
          message: data.message || "The dispute has been resolved.",
          actionLabel: orderId ? "View Order" : null,
          actionLink: orderId ? `/orders/${orderId}` : "/orders",
        };
      } else if (data.title && data.message) {
        // Generic fallback for any other notifications
        toastConfig = {
          type: data.type || "INFO",
          title: data.title,
          message: data.message,
          actionLabel: data.reference_id ? "View Details" : null,
          actionLink:
            data.reference_type === "ORDER"
              ? `/orders/${data.reference_id}`
              : data.reference_type === "AUCTION"
              ? `/auctions/${data.reference_id}`
              : null,
        };
      }

      if (toastConfig) {
        addToast(toastConfig);

        // Immediately increment unread count for navbar badge
        setUnreadCount((c) => c + 1);

        // Prepend to persistent notifications list in state
        const newNotifItem = {
          notification_id:
            data.notification_id || `ws-${Date.now()}`,
          id: data.notification_id || `ws-${Date.now()}`,
          user_id: currentUserId,
          type: data.type,
          title: toastConfig.title,
          message: toastConfig.message,
          reference_type:
            data.reference_type ||
            (t === "OUTBID" || t === "AUCTION_WON"
              ? "AUCTION"
              : "ORDER"),
          reference_id:
            data.reference_id ||
            data.auction_id ||
            data.order_id ||
            "",
          is_read: false,
          created_at: new Date().toISOString(),
        };

        setNotifications((prev) => [newNotifItem, ...prev]);
      }
    },
    [user, addToast]
  );

  // Global WebSocket connection lifecycle
  useEffect(() => {
    if (!user) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }

      return;
    }

    let isMounted = true;
    let reconnectAttempts = 0;

    function connectWs() {
      if (!isMounted) return;

      const protocol =
        window.location.protocol === "https:" ? "wss:" : "ws:";
      const host = window.location.hostname || "localhost";

      const wsBaseUrl =
        import.meta.env.VITE_WS_BASE_URL || `${protocol}//${host}:8081`;

      const wsUrl = `${wsBaseUrl}/ws`;

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          reconnectAttempts = 0;
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            handleRealtimeEvent(data);
          } catch {
            // ignore malformed ws messages
          }
        };

        ws.onerror = () => {
          // handled in onclose
        };

        ws.onclose = () => {
          if (!isMounted) return;

          // Exponential backoff reconnect
          const delay = Math.min(
            1000 * Math.pow(1.5, reconnectAttempts),
            10000
          );

          reconnectAttempts += 1;
          reconnectTimeoutRef.current = setTimeout(connectWs, delay);
        };
      } catch {
        if (isMounted) {
          reconnectTimeoutRef.current = setTimeout(connectWs, 3000);
        }
      }
    }

    connectWs();

    return () => {
      isMounted = false;

      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };
  }, [user, handleRealtimeEvent]);

  // Load unread count and notifications on user change
  useEffect(() => {
    if (user) {
      fetchUnreadCount();
      fetchNotifications();
    } else {
      setNotifications([]);
      setUnreadCount(0);
      setToasts([]);
      setError(null);
    }
  }, [user, fetchUnreadCount, fetchNotifications]);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        error,
        toasts,
        addToast,
        removeToast,
        showToast,
        fetchNotifications,
        fetchUnreadCount,
        markAsRead,
        markAllAsRead,
        refreshNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}