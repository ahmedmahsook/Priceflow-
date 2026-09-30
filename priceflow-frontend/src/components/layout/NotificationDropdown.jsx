import React, { useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useNotifications } from "../../hooks/useNotifications";
import { BellIcon, CheckIcon, AlertCircleIcon, ClockIcon, ShieldCheckIcon } from "../ui/icons";
import { formatTimeAgo, getNotificationLink } from "../../utils/formatters";

function NotificationTypeBadge({ type }) {
  const t = (type || "").toUpperCase();
  switch (t) {
    case "OUTBID":
      return <span className="text-[10px] font-bold text-amber-600 uppercase">Outbid</span>;
    case "AUCTION_WON":
      return <span className="text-[10px] font-bold text-emerald-600 uppercase">Won</span>;
    case "ORDER_STATUS":
      return <span className="text-[10px] font-bold text-blue-600 uppercase">Order</span>;
    case "REFUND":
      return <span className="text-[10px] font-bold text-teal-600 uppercase">Refund</span>;
    case "DISPUTE_RESOLVED":
      return <span className="text-[10px] font-bold text-purple-600 uppercase">Dispute</span>;
    default:
      return <span className="text-[10px] font-bold text-gray-500 uppercase">Notice</span>;
  }
}

export default function NotificationDropdown({ isOpen, onClose }) {
  const dropdownRef = useRef(null);
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    loading,
    error,
    markAsRead,
    markAllAsRead,
    fetchNotifications,
  } = useNotifications();

  // Close on escape key
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (
        isOpen &&
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target)
      ) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const recentNotifications = notifications.slice(0, 6);

  const handleItemClick = async (notif) => {
    const id = notif.notification_id || notif.id;
    if (!notif.is_read && id) {
      try {
        await markAsRead(id);
      } catch {
        // Continue navigation even if network mark fails
      }
    }
    onClose();
    const link = getNotificationLink(notif);
    if (link) {
      navigate(link);
    }
  };

  const handleMarkAll = async (e) => {
    e.stopPropagation();
    try {
      await markAllAsRead();
    } catch {
      // Handled in context
    }
  };

  return (
    <div
      ref={dropdownRef}
      className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] rounded-xl border border-[#BEC9C5] bg-white shadow-xl z-50 overflow-hidden font-body animate-in fade-in zoom-in-95 duration-100"
      style={{ top: "100%" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E2E2E5] px-4 py-3 bg-[#FAFCFB]">
        <div className="flex items-center gap-2">
          <span className="font-heading text-xs font-extrabold text-[#0B1C30]">
            Notifications
          </span>
          {unreadCount > 0 && (
            <span className="rounded-full bg-[#00453D] px-2 py-0.5 text-[10px] font-bold text-white">
              {unreadCount > 99 ? "99+" : unreadCount} new
            </span>
          )}
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="flex items-center gap-1 font-body text-[11px] font-semibold text-[#005F54] hover:text-[#00453D] hover:underline"
          >
            <CheckIcon width={12} height={12} />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {/* Body List */}
      <div className="max-h-[380px] overflow-y-auto divide-y divide-[#F1F5F4]">
        {loading && notifications.length === 0 && (
          <div className="p-8 text-center text-[#5D5E61]">
            <div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-[#00453D] border-t-transparent"></div>
            <p className="mt-2 text-xs">Loading notifications…</p>
          </div>
        )}

        {error && notifications.length === 0 && (
          <div className="p-4 text-center text-xs text-[#BA1A1A]">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => fetchNotifications()}
              className="mt-2 text-[11px] font-bold text-[#005F54] hover:underline"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && recentNotifications.length === 0 && !error && (
          <div className="p-8 text-center text-[#5D5E61] space-y-1">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#F8F9FF] text-gray-400">
              <BellIcon width={18} height={18} />
            </div>
            <p className="text-xs font-semibold text-[#0B1C30]">
              No notifications yet.
            </p>
            <p className="text-[11px] text-[#5D5E61]">
              Updates on bids, won auctions, and orders will appear here.
            </p>
          </div>
        )}

        {recentNotifications.map((notif) => {
          const notifId = notif.notification_id || notif.id;
          const isUnread = !notif.is_read;

          return (
            <div
              key={notifId}
              onClick={() => handleItemClick(notif)}
              className={`p-3.5 transition-colors cursor-pointer flex items-start gap-3 text-left ${
                isUnread
                  ? "bg-[#F0FDF4] hover:bg-emerald-50"
                  : "bg-white hover:bg-[#F8F9FF]"
              }`}
            >
              {/* Unread indicator */}
              <div className="pt-1 shrink-0">
                {isUnread ? (
                  <span className="block h-2 w-2 rounded-full bg-[#005F54]"></span>
                ) : (
                  <span className="block h-2 w-2 rounded-full bg-transparent"></span>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <span
                    className={`text-xs truncate ${
                      isUnread
                        ? "font-bold text-[#0B1C30]"
                        : "font-medium text-[#3F4946]"
                    }`}
                  >
                    {notif.title || "Notification"}
                  </span>
                  <span className="font-mono text-[10px] text-[#6F7976] shrink-0">
                    {formatTimeAgo(notif.created_at)}
                  </span>
                </div>

                <p className="text-[11px] text-[#5D5E61] line-clamp-2 leading-relaxed">
                  {notif.message}
                </p>

                <div className="mt-1.5 flex items-center justify-between">
                  <NotificationTypeBadge type={notif.type} />
                  <span className="text-[10px] font-semibold text-[#005F54]">
                    Open →
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="border-t border-[#E2E2E5] bg-[#FAFCFB] p-2.5 text-center">
        <Link
          to="/notifications"
          onClick={onClose}
          className="block w-full rounded-md py-1 font-body text-xs font-bold text-[#00453D] hover:bg-[#EAF5F2] hover:text-[#005F54] transition-colors"
        >
          View all notifications →
        </Link>
      </div>
    </div>
  );
}
