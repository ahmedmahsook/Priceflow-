import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useNotifications } from "../hooks/useNotifications";
import { useAuth } from "../hooks/useAuth";
import {
  BellIcon,
  CheckIcon,
  ClockIcon,
  ShieldCheckIcon,
  AlertCircleIcon,
} from "../components/ui/icons";
import { formatTimeAgo, formatDate, getNotificationLink } from "../utils/formatters";

function NotificationTypeIcon({ type }) {
  const t = (type || "").toUpperCase();
  switch (t) {
    case "OUTBID":
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 border border-amber-200">
          <ClockIcon width={18} height={18} />
        </div>
      );
    case "AUCTION_WON":
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[#005F54] border border-emerald-200">
          <span className="text-sm">🏆</span>
        </div>
      );
    case "ORDER_STATUS":
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600 border border-blue-200">
          <span className="text-sm">📦</span>
        </div>
      );
    case "REFUND":
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700 border border-teal-200">
          <ShieldCheckIcon width={18} height={18} />
        </div>
      );
    case "DISPUTE_RESOLVED":
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-purple-50 text-purple-600 border border-purple-200">
          <AlertCircleIcon width={18} height={18} />
        </div>
      );
    default:
      return (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-600 border border-gray-200">
          <BellIcon width={18} height={18} />
        </div>
      );
  }
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    loading,
    error,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  const [filter, setFilter] = useState("ALL"); // "ALL" | "UNREAD"
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkAll = async () => {
    try {
      setMarkingAll(true);
      await markAllAsRead();
    } catch {
      // error handled in context
    } finally {
      setMarkingAll(false);
    }
  };

  const handleItemClick = async (notif) => {
    const id = notif.notification_id || notif.id;
    if (!notif.is_read && id) {
      try {
        await markAsRead(id);
      } catch {
        // continue navigation
      }
    }
    const targetUrl = getNotificationLink(notif);
    if (targetUrl) {
      navigate(targetUrl);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-16 text-center font-body">
        <div className="rounded-lg border border-[#BEC9C5] bg-white p-8 max-w-md mx-auto space-y-4 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-500">
            <BellIcon width={24} height={24} />
          </div>
          <h2 className="font-heading text-lg font-bold text-[#0B1C30]">
            Sign in to view notifications
          </h2>
          <p className="text-xs text-[#5D5E61]">
            Track your bids, outbid updates, won auctions, and order activities.
          </p>
          <Link
            to="/login"
            className="inline-block rounded-md bg-[#00453D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#005F54] transition-colors"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const filteredNotifications = notifications.filter((n) => {
    if (filter === "UNREAD") return !n.is_read;
    return true;
  });

  return (
    <div className="mx-auto max-w-[900px] px-4 py-8 font-body">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#E2E2E5] pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#00453D] text-white shadow-xs">
            <BellIcon width={20} height={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading text-2xl font-extrabold text-[#0B1C30]">
                Notifications
              </h1>
              {unreadCount > 0 && (
                <span className="inline-flex items-center rounded-full bg-[#005F54] px-2 py-0.5 text-[11px] font-bold text-white">
                  {unreadCount > 99 ? "99+" : unreadCount} new
                </span>
              )}
            </div>
            <p className="text-xs text-[#5D5E61]">
              Live updates on your active auctions, orders, and wallet activity.
            </p>
          </div>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAll}
            disabled={markingAll}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-md border border-[#BEC9C5] bg-white px-3.5 py-2 text-xs font-semibold text-[#005F54] hover:bg-[#F8F9FF] transition-colors disabled:opacity-50"
          >
            <CheckIcon width={14} height={14} />
            <span>{markingAll ? "Marking all…" : "Mark all as read"}</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="mb-4 flex items-center gap-2 border-b border-[#E2E2E5] pb-2">
        <button
          type="button"
          onClick={() => setFilter("ALL")}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
            filter === "ALL"
              ? "bg-[#00453D] text-white"
              : "text-[#5D5E61] hover:text-[#0B1C30] hover:bg-gray-100"
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter("UNREAD")}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
            filter === "UNREAD"
              ? "bg-[#00453D] text-white"
              : "text-[#5D5E61] hover:text-[#0B1C30] hover:bg-gray-100"
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {/* Error state */}
      {error && (
        <div className="mb-4 flex items-center justify-between rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-[#BA1A1A]">
          <div className="flex items-center gap-2">
            <AlertCircleIcon width={16} height={16} className="shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchNotifications()}
            className="font-bold underline hover:text-[#900]"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading state */}
      {loading && notifications.length === 0 && (
        <div className="rounded-lg border border-[#E2E2E5] bg-white p-12 text-center text-[#5D5E61] shadow-xs">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-3 border-[#00453D] border-t-transparent"></div>
          <p className="mt-3 text-xs font-medium">Loading notifications…</p>
        </div>
      )}

      {/* Empty state */}
      {!loading && filteredNotifications.length === 0 && (
        <div className="rounded-lg border border-[#E2E2E5] bg-white p-12 text-center text-[#5D5E61] shadow-xs space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F8F9FF] text-gray-400 border border-[#E2E2E5]">
            <BellIcon width={22} height={22} />
          </div>
          <h3 className="font-heading text-sm font-bold text-[#0B1C30]">
            {filter === "UNREAD"
              ? "No unread notifications"
              : "No notifications yet."}
          </h3>
          <p className="text-xs text-[#5D5E61] max-w-sm mx-auto">
            {filter === "UNREAD"
              ? "You're all caught up! Check back later for new updates."
              : "Activity regarding your bids, won items, order tracking, and escrow status will appear here."}
          </p>
          {filter === "UNREAD" && (
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className="mt-2 text-xs font-semibold text-[#005F54] hover:underline"
            >
              View all notifications
            </button>
          )}
        </div>
      )}

      {/* Notification List */}
      {filteredNotifications.length > 0 && (
        <div className="space-y-2.5">
          {filteredNotifications.map((notif) => {
            const notifId = notif.notification_id || notif.id;
            const isUnread = !notif.is_read;

            return (
              <div
                key={notifId}
                onClick={() => handleItemClick(notif)}
                className={`group flex items-start gap-4 rounded-lg border p-4 cursor-pointer transition-all ${
                  isUnread
                    ? "border-[#8CD6C8] bg-[#F0FDF4] shadow-xs hover:border-[#005F54] hover:bg-emerald-50/70"
                    : "border-[#E2E2E5] bg-white hover:border-[#BEC9C5] hover:bg-[#F8F9FF]"
                }`}
              >
                <NotificationTypeIcon type={notif.type} />

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h4
                        className={`text-sm ${
                          isUnread
                            ? "font-extrabold text-[#0B1C30]"
                            : "font-semibold text-[#3F4946]"
                        }`}
                      >
                        {notif.title || "Notification"}
                      </h4>
                      {isUnread && (
                        <span className="h-2 w-2 rounded-full bg-[#005F54]"></span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-[#6F7976] shrink-0" title={formatDate(notif.created_at)}>
                      {formatTimeAgo(notif.created_at)}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-[#5D5E61] leading-relaxed">
                    {notif.message}
                  </p>

                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#6F7976] bg-black/5 px-1.5 py-0.5 rounded">
                      {notif.type || "INFO"}
                    </span>
                    <span className="text-[11px] font-semibold text-[#005F54] group-hover:underline">
                      View details →
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
