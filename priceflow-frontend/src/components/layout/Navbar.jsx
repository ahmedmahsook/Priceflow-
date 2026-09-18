import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { BellIcon, ChevronDownIcon } from "../ui/icons";

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { label: "Auctions", path: "/auctions" },
    { label: "My Bids", path: "/bids" },
    { label: "Wallet", path: "/wallet" },
    { label: "Matches", path: "/matches" },
    { label: "Watchlist", path: "/watchlist" },
    { label: "Analytics", path: "/analytics" },
    { label: "Settings", path: "/settings" },
  ];

  if (user?.role === "ADMIN" || user?.role === "admin") {
    navLinks.push({ label: "Admin", path: "/admin" });
  }

  function handleLogout() {
    logout();
    setDropdownOpen(false);
    navigate("/login");
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E2E2E5] bg-[#FFFFFF] h-13 flex items-center">
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between px-4 sm:px-6">
        {/* Left: Compact Brand & Navigation */}
        <div className="flex items-center gap-8">
          {/* Logo: [P] PriceFlow */}
          <Link to="/" className="flex items-center gap-2 text-decoration-none">
            <div className="flex h-6.5 w-6.5 items-center justify-center rounded bg-[#00453D] text-white font-heading font-extrabold text-xs">
              P
            </div>
            <span className="font-heading text-[14px] font-bold text-[#00453D] tracking-tight">
              PriceFlow
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6">
            {navLinks.map((link) => {
              const isActive =
                link.path === "/"
                  ? location.pathname === "/"
                  : location.pathname.startsWith(link.path);

              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`py-1 font-body text-[13px] transition-colors relative ${
                    isActive
                      ? "text-[#00453D] font-semibold border-b-2 border-[#00453D]"
                      : "text-[#3F4946] hover:text-[#005F54]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Minimal User Control & Notifications */}
        <div className="flex items-center gap-4">
          {/* Notification Icon */}
          <button
            type="button"
            className="relative text-[#5D5E61] hover:text-[#0B1C30] p-1 transition-colors"
            title="Notifications"
          >
            <BellIcon width={16} height={16} />
            <span className="absolute top-1 right-1 flex h-1.5 w-1.5">
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#005F54]"></span>
            </span>
          </button>

          {/* Compact User Area */}
          <div className="relative">
            {user ? (
              <div>
                <button
                  type="button"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2 font-body text-[12px] text-[#0B1C30] hover:text-[#00453D] transition-colors"
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#00453D] font-mono text-[10px] font-bold text-white uppercase">
                    {user.email ? user.email[0] : "U"}
                  </div>
                  <span className="hidden sm:inline font-medium max-w-[120px] truncate">
                    {user.email}
                  </span>
                  <ChevronDownIcon width={11} height={11} className="text-[#6F7976]" />
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-44 rounded-md border border-[#BEC9C5] bg-[#FFFFFF] py-1 shadow-md z-50">
                    <div className="px-3 py-1.5 border-b border-[#E2E2E5]">
                      <p className="font-body text-xs font-semibold text-[#0B1C30] truncate">{user.email}</p>
                      <p className="font-mono text-[10px] text-[#6F7976] uppercase">{user.role || "User"}</p>
                    </div>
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
                  className="font-medium text-[#3F4946] hover:text-[#00453D]"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="font-semibold text-[#00453D] hover:underline"
                >
                  Sign Up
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
        <div className="absolute top-full left-0 right-0 border-b border-[#E2E2E5] bg-[#FFFFFF] px-4 py-2 space-y-1 shadow-md lg:hidden z-50">
          {navLinks.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-1.5 font-body text-xs font-medium text-[#3F4946] hover:text-[#00453D]"
            >
              {link.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
