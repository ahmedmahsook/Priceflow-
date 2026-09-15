import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import {
  GridIcon,
  UserIcon,
  ClockIcon,
  TrendingUpIcon,
  ChevronDownIcon,
} from "../ui/icons";

export default function AdminLayout({ children, activeTab, setActiveTab }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const adminNavItems = [
    { key: "dashboard", label: "Dashboard", icon: GridIcon },
    { key: "users", label: "Users", icon: UserIcon },
    { key: "auctions", label: "Auctions", icon: ClockIcon },
    { key: "matches", label: "Matches", icon: TrendingUpIcon },
  ];

  function handleLogout() {
    logout();
    navigate("/login");
  }

  function handleNavClick(key) {
    if (setActiveTab) {
      setActiveTab(key);
    }
    setMobileDrawerOpen(false);
  }

  return (
    <div className="flex min-h-screen bg-[#F8F9FF] font-body text-[#3F4946]">
      {/* Desktop Sidebar (230px Wide) */}
      <aside className="hidden lg:flex w-[230px] flex-col justify-between border-r border-[#E2E2E5] bg-[#FFFFFF] sticky top-0 h-screen z-30 shrink-0">
        <div className="flex flex-col">
          {/* Sidebar Top Branding */}
          <div className="px-5 py-4 border-b border-[#E2E2E5] flex flex-col gap-1">
            <Link to="/" className="flex items-center gap-2 text-decoration-none">
              <div className="flex h-6.5 w-6.5 items-center justify-center rounded bg-[#00453D] text-white font-heading font-extrabold text-xs">
                P
              </div>
              <span className="font-heading text-[15px] font-bold text-[#00453D] tracking-tight">
                PriceFlow
              </span>
            </Link>
            <span className="font-body text-[10px] font-bold text-[#005F54] uppercase tracking-widest pl-0.5">
              ADMIN CONSOLE
            </span>
          </div>

          {/* Main Admin Navigation */}
          <nav className="p-3 space-y-1">
            {adminNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleNavClick(item.key)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-md font-body text-[13px] transition-colors ${
                    isActive
                      ? "bg-[#E8F5F2] text-[#00453D] font-semibold"
                      : "text-[#3F4946] hover:text-[#005F54] hover:bg-[#F8F9FF]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon width={16} height={16} className={isActive ? "text-[#00453D]" : "text-[#5D5E61]"} />
                    <span>{item.label}</span>
                  </div>
                  {isActive && <span className="w-1 h-4 bg-[#00453D] rounded-r" />}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom Actions */}
        <div className="p-3 border-t border-[#E2E2E5] space-y-1">
          <Link
            to="/settings"
            className="flex items-center gap-2.5 px-3 py-2 font-body text-[13px] text-[#3F4946] hover:text-[#00453D] hover:bg-[#F8F9FF] rounded-md transition-colors"
          >
            <svg className="w-4 h-4 text-[#5D5E61]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Settings
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 font-body text-[13px] text-[#BA1A1A] hover:bg-rose-50 rounded-md transition-colors"
          >
            <svg className="w-4 h-4 text-[#BA1A1A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Body */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Admin Top Bar */}
        <header className="sticky top-0 z-20 h-12 border-b border-[#E2E2E5] bg-[#FFFFFF] px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Mobile drawer toggle */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden text-[#5D5E61] hover:text-[#0B1C30]"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <span className="font-heading text-sm font-bold text-[#0B1C30]">
              Operations Console
            </span>
          </div>

          {/* Right User Control */}
          <div className="flex items-center gap-3">
            <span className="font-mono text-[10px] font-bold text-[#00453D] bg-[#E8F5F2] px-2 py-0.5 rounded border border-[#BEC9C5] uppercase">
              Role: {user?.role || "ADMIN"}
            </span>

            <div className="relative">
              <button
                type="button"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2 font-body text-xs text-[#0B1C30] hover:text-[#00453D]"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#00453D] font-mono text-[10px] font-bold text-white uppercase">
                  {user?.email ? user.email[0] : "A"}
                </div>
                <span className="hidden sm:inline font-medium max-w-[120px] truncate">
                  {user?.email || "Admin User"}
                </span>
                <ChevronDownIcon width={11} height={11} className="text-[#6F7976]" />
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-44 rounded-md border border-[#BEC9C5] bg-[#FFFFFF] py-1 shadow-md z-50">
                  <div className="px-3 py-1.5 border-b border-[#E2E2E5]">
                    <p className="font-body text-xs font-semibold text-[#0B1C30] truncate">{user?.email}</p>
                    <p className="font-mono text-[10px] text-[#6F7976] uppercase">Admin User</p>
                  </div>
                  <Link
                    to="/settings"
                    onClick={() => setUserDropdownOpen(false)}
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
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative flex w-[230px] flex-col justify-between border-r border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xl z-50">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded bg-[#00453D] text-white font-heading font-extrabold text-xs">
                    P
                  </div>
                  <span className="font-heading text-sm font-bold text-[#00453D]">
                    PriceFlow Admin
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="text-[#6F7976] hover:text-[#0B1C30]"
                >
                  &times;
                </button>
              </div>

              <nav className="space-y-1">
                {adminNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleNavClick(item.key)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md font-body text-xs transition-colors ${
                        isActive
                          ? "bg-[#E8F5F2] text-[#00453D] font-semibold"
                          : "text-[#3F4946] hover:text-[#005F54]"
                      }`}
                    >
                      <Icon width={16} height={16} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="border-t border-[#E2E2E5] pt-3 space-y-1">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 font-body text-xs text-[#BA1A1A] hover:bg-rose-50 rounded-md"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
