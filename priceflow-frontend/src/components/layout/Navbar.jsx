import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useNotifications } from "../../hooks/useNotifications";
import NotificationDropdown from "./NotificationDropdown";
import { BellIcon, ChevronDownIcon } from "../ui/icons";

const ADMIN_NAV_PERMISSIONS = [
  "DASHBOARD_VIEW",
  "AUCTION_VIEW",
  "ORDER_VIEW",
  "ESCROW_VIEW",
  "WALLET_VIEW",
  "TRANSACTION_VIEW",
  "USER_VIEW",
  "DISPUTE_VIEW",
  "ROLE_VIEW",
  "PERMISSION_VIEW",
];

export default function Navbar() {
  const { user, logout, hasPermission } = useAuth();
  const { unreadCount } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { label: "Auctions", path: "/auctions" },
    { label: "My Auctions", path: "/auctions?tab=my" },
    { label: "My Bids", path: "/bids" },
    { label: "Wallet", path: "/wallet" },
    { label: "Orders", path: "/orders" },
    { label: "Notifications", path: "/notifications" },
  ];

  const hasAdminAccess = Boolean(
    user?.is_admin === true ||
      ADMIN_NAV_PERMISSIONS.some((perm) => hasPermission(perm))
  );

  if (hasAdminAccess) {
    navLinks.push({ label: "Admin", path: "/admin" });
  }

  function handleLogout() {
    logout();
    setDropdownOpen(false);
    setNotificationOpen(false);
    navigate("/login");
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E2E2E5] bg-[#FFFFFF] h-13 flex items-center">
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between px-4 sm:px-6">
        {/* Left: Compact Brand & Navigation */}
        <div className="flex items-center gap-8">
          {/* Logo: [P] PRICEFLOW + PRO */}
          <Link to="/" className="flex items-center gap-2 text-decoration-none">
            <div className="flex h-6.5 w-6.5 items-center justify-center rounded bg-[#00453D] text-white font-heading font-extrabold text-xs">
              P
            </div>
            <span className="font-heading text-[14px] font-extrabold text-[#0B1C30] tracking-tight uppercase">
              PRICEFLOW
            </span>
            <span className="rounded border border-[#E2E8F0] bg-[#F8F9FF] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#64748B]">
              PRO
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1">
            <Link
              to="/auctions"
              className={`px-3 py-1.5 font-body text-[13px] transition-colors rounded-md ${
                location.pathname === "/auctions" && !location.search.includes("tab=my")
                  ? "bg-[#00453D] text-white font-semibold shadow-xs"
                  : "text-[#475569] font-medium hover:text-[#00453D] hover:bg-slate-50"
              }`}
            >
              Auctions
            </Link>
            <a
              href="/#how-it-works"
              className="px-3 py-1.5 font-body text-[13px] font-medium text-[#475569] hover:text-[#00453D] hover:bg-slate-50 rounded-md transition-colors"
            >
              How It Works
            </a>

            {user && (
              <>
                <Link
                  to="/auctions?tab=my"
                  className={`px-3 py-1.5 font-body text-[13px] transition-colors rounded-md ${
                    location.pathname === "/auctions" && location.search.includes("tab=my")
                      ? "bg-[#00453D] text-white font-semibold shadow-xs"
                      : "text-[#475569] font-medium hover:text-[#00453D] hover:bg-slate-50"
                  }`}
                >
                  My Auctions
                </Link>
                <Link
                  to="/bids"
                  className={`px-3 py-1.5 font-body text-[13px] transition-colors rounded-md ${
                    location.pathname.startsWith("/bids")
                      ? "bg-[#00453D] text-white font-semibold shadow-xs"
                      : "text-[#475569] font-medium hover:text-[#00453D] hover:bg-slate-50"
                  }`}
                >
                  My Bids
                </Link>
                <Link
                  to="/wallet"
                  className={`px-3 py-1.5 font-body text-[13px] transition-colors rounded-md ${
                    location.pathname.startsWith("/wallet")
                      ? "bg-[#00453D] text-white font-semibold shadow-xs"
                      : "text-[#475569] font-medium hover:text-[#00453D] hover:bg-slate-50"
                  }`}
                >
                  Wallet
                </Link>
                <Link
                  to="/orders"
                  className={`px-3 py-1.5 font-body text-[13px] transition-colors rounded-md ${
                    location.pathname.startsWith("/orders")
                      ? "bg-[#00453D] text-white font-semibold shadow-xs"
                      : "text-[#475569] font-medium hover:text-[#00453D] hover:bg-slate-50"
                  }`}
                >
                  Orders
                </Link>
                {hasAdminAccess && (
                  <Link
                    to="/admin"
                    className={`px-3 py-1.5 font-body text-[13px] transition-colors rounded-md ${
                      location.pathname.startsWith("/admin")
                        ? "bg-[#00453D] text-white font-semibold shadow-xs"
                        : "text-[#475569] font-medium hover:text-[#00453D] hover:bg-slate-50"
                    }`}
                  >
                    Admin
                  </Link>
                )}
              </>
            )}
          </nav>
        </div>

        {/* Right: Minimal User Control & Notifications */}
        <div className="flex items-center gap-3">
          {/* Notification Bell Dropdown Button */}
          {user && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationOpen(!notificationOpen);
                  setDropdownOpen(false);
                }}
                className="relative text-[#5D5E61] hover:text-[#0B1C30] p-1.5 transition-colors rounded-full hover:bg-gray-100"
                title="Notifications"
                id="navbar-notification-bell"
              >
                <BellIcon width={18} height={18} />
                {unreadCount > 0 && (
                  <span className="absolute 1 top-0.5 right-0.5 flex h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white"></span>
                )}
              </button>

              <NotificationDropdown
                isOpen={notificationOpen}
                onClose={() => setNotificationOpen(false)}
              />
            </div>
          )}

          <div className="relative">
            {user ? (
              <div>
                <button
                  type="button"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2 font-body text-[12px] text-[#0B1C30] hover:text-[#00453D] transition-colors"
                >
                  <div className="hidden sm:flex items-center gap-1.5 leading-tight">
                    <span className="font-bold text-[#0B1C30] uppercase text-xs">
                      {user.name || (user.username ? (user.username.startsWith("@") ? user.username.slice(1) : user.username) : user.email ? user.email.split("@")[0] : "User")}
                    </span>
                    <span className="text-[11px] text-[#64748B] font-normal">
                      {user.is_admin || user.role === "ADMIN" ? "Admin" : user.role || user.tier || "Member"}
                    </span>
                  </div>
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#00453D] font-mono text-xs font-bold text-white uppercase shadow-xs">
                    {user.name ? user.name[0] : user.username ? user.username.replace("@", "")[0] : user.email ? user.email[0] : "U"}
                  </div>
                  <ChevronDownIcon width={14} height={14} className="text-[#64748B]" />
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-48 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] py-1 shadow-md z-50">
                    <div className="px-3 py-2 border-b border-[#F1F5F9]">
                      <p className="font-body text-xs font-semibold text-[#0B1C30] truncate">
                        {user.name || user.email || "User"}
                      </p>
                      {user.username && (
                        <p className="font-mono text-[11px] text-[#005F54] truncate">
                          {user.username.startsWith("@") ? user.username : `@${user.username}`}
                        </p>
                      )}
                      <p className="font-mono text-[10px] text-[#64748B] uppercase">
                        {user.is_admin || user.role === "ADMIN" ? "ADMIN" : user.role || "USER"}
                      </p>
                    </div>
                    <Link
                      to="/orders"
                      onClick={() => setDropdownOpen(false)}
                      className="block px-3 py-1.5 font-body text-xs text-[#3F4946] hover:bg-[#F8F9FF]"
                    >
                      Orders
                    </Link>
                    <Link
                      to="/wallet"
                      onClick={() => setDropdownOpen(false)}
                      className="block px-3 py-1.5 font-body text-xs text-[#3F4946] hover:bg-[#F8F9FF]"
                    >
                      Wallet
                    </Link>
                    <Link
                      to="/settings"
                      onClick={() => setDropdownOpen(false)}
                      className="block px-3 py-1.5 font-body text-xs text-[#3F4946] hover:bg-[#F8F9FF]"
                    >
                      Settings
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left px-3 py-1.5 font-body text-xs text-[#BA1A1A] hover:bg-rose-50"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-3 font-body text-xs">
                <Link
                  to="/login"
                  className="font-medium text-[#475569] hover:text-[#00453D] transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="rounded-md bg-[#00453D] px-3.5 py-1.5 font-semibold text-white shadow-xs hover:bg-[#003730] transition-colors"
                >
                  Create Account
                </Link>
                <Link
                  to="/login"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#00453D] text-white hover:bg-[#003730] transition-colors"
                  title="Account"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-1 text-[#5D5E61] hover:text-[#0B1C30]"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="absolute top-full left-0 right-0 border-b border-[#E2E2E5] bg-[#FFFFFF] px-4 py-3 space-y-1 shadow-md lg:hidden z-50">
          <Link
            to="/auctions"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-between px-3 py-2 font-body text-xs font-medium text-[#3F4946] hover:text-[#00453D] hover:bg-[#F8F9FF] rounded-md"
          >
            <span>Auctions</span>
          </Link>
          <a
            href="/#how-it-works"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-between px-3 py-2 font-body text-xs font-medium text-[#3F4946] hover:text-[#00453D] hover:bg-[#F8F9FF] rounded-md"
          >
            <span>How It Works</span>
          </a>
          {user ? (
            navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between px-3 py-2 font-body text-xs font-medium text-[#3F4946] hover:text-[#00453D] hover:bg-[#F8F9FF] rounded-md"
              >
                <span>{link.label}</span>
                {link.path === "/notifications" && unreadCount > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#005F54] px-1 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            ))
          ) : (
            <div className="pt-2 border-t border-slate-100 flex gap-2">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center py-2 border border-slate-200 rounded text-xs font-semibold text-[#0B1C30]"
              >
                Login
              </Link>
              <Link
                to="/signup"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center py-2 bg-[#00453D] text-white rounded text-xs font-semibold"
              >
                Create Account
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
