import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import {
  GridIcon,
  UserIcon,
  ClockIcon,
  TrendingUpIcon,
  ChevronDownIcon,
  ShieldCheckIcon,
  LockIcon,
  SearchIcon,
  BellIcon,
} from "../ui/icons";

export default function AdminLayout({ children, activeTab, setActiveTab }) {
  const { user, logout, hasPermission, permissions } = useAuth();
  const navigate = useNavigate();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const isSuperAdmin = Boolean(user?.is_admin);

  const adminNavGroups = [
    {
      group: "OVERVIEW",
      items: [
        {
          key: "dashboard",
          label: "Dashboard",
          icon: GridIcon,
          permission: "DASHBOARD_VIEW",
        },
      ],
    },
    {
      group: "MARKETPLACE",
      items: [
        {
          key: "auctions",
          label: "Auctions",
          icon: ClockIcon,
          permission: "AUCTION_VIEW",
        },
        {
          key: "orders",
          label: "Orders",
          icon: TrendingUpIcon,
          permission: "ORDER_VIEW",
        },
      ],
    },
    {
      group: "FINANCE",
      items: [
        {
          key: "escrow",
          label: "Escrow",
          icon: LockIcon,
          permission: "ESCROW_VIEW",
        },
        {
          key: "wallet",
          label: "Wallet & Transactions",
          icon: ShieldCheckIcon,
          permission: ["WALLET_VIEW", "TRANSACTION_VIEW"],
        },
      ],
    },
    {
      group: "USERS",
      items: [
        {
          key: "users",
          label: "All Users",
          icon: UserIcon,
          permission: "USER_VIEW",
        },
      ],
    },
    {
      group: "SUPPORT",
      items: [
        {
          key: "disputes",
          label: "Disputes",
          icon: ShieldCheckIcon,
          permission: "DISPUTE_VIEW",
        },
      ],
    },
    {
      group: "ACCESS CONTROL",
      items: [
        {
          key: "roles",
          label: "Roles",
          icon: ShieldCheckIcon,
          permission: "ROLE_VIEW",
        },
        {
          key: "permissions",
          label: "Permissions",
          icon: LockIcon,
          permission: "PERMISSION_VIEW",
        },
      ],
    },
  ];

  const visibleAdminNavGroups = useMemo(() => {
    // Super Admin bypasses frontend permission filtering.
    if (isSuperAdmin) {
      return adminNavGroups;
    }

    return adminNavGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          if (!item.permission) {
            return true;
          }

          if (Array.isArray(item.permission)) {
            return item.permission.some((permission) =>
              hasPermission(permission)
            );
          }

          return hasPermission(item.permission);
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [isSuperAdmin, hasPermission, permissions]);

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

  const userName = user?.name || user?.username || "Admin User";
  const userRole = user?.is_admin ? "Super Admin" : "Staff Administrator";

  return (
    <div className="flex min-h-screen bg-[#F8F9FF] font-body text-[#3F4946]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[230px] flex-col justify-between border-r border-[#E2E2E5] bg-[#FFFFFF] sticky top-0 h-screen z-30 shrink-0">
        <div className="flex flex-col overflow-y-auto no-scrollbar">
          {/* Sidebar Top Branding */}
          <div className="px-5 py-4 border-b border-[#E2E2E5] flex flex-col gap-0.5">
            <Link
              to="/"
              className="flex items-center gap-2 text-decoration-none"
            >
              <div className="flex h-6.5 w-6.5 items-center justify-center rounded bg-[#00453D] text-white font-heading font-extrabold text-xs">
                P
              </div>

              <span className="font-heading text-[15px] font-bold text-[#00453D] tracking-tight">
                PriceFlow
              </span>
            </Link>

            <span className="font-body text-[9px] font-bold text-[#6F7976] uppercase tracking-widest pl-0.5">
              ADMIN CONSOLE
            </span>
          </div>

          {/* Grouped Admin Navigation */}
          <div className="p-3 space-y-4">
            {visibleAdminNavGroups.map((group) => (
              <div key={group.group} className="space-y-1">
                <span className="block px-3 font-mono text-[9px] font-bold text-[#6F7976] uppercase tracking-wider">
                  {group.group}
                </span>

                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.key;

                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleNavClick(item.key)}
                      className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg font-body text-xs transition-colors ${
                        isActive
                          ? "bg-[#00453D] text-white font-bold shadow-xs"
                          : "text-[#3F4946] hover:text-[#00453D] hover:bg-[#F0F5FA]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Icon
                          width={14}
                          height={14}
                          className={
                            isActive
                              ? "text-white"
                              : "text-[#5D5E61]"
                          }
                        />

                        <span>{item.label}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Sidebar Bottom Profile & Actions */}
        <div className="p-3 border-t border-[#E2E2E5] space-y-2 bg-[#FFFFFF]">
          {/* Admin User Info */}
          <div className="flex items-center gap-2.5 px-3 py-1.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#00453D] text-white font-mono text-xs font-bold shrink-0">
              {userName[0]}
            </div>

            <div className="space-y-0 text-left overflow-hidden">
              <span className="block font-bold text-[#0B1C30] text-xs truncate">
                {userName}
              </span>

              <span className="block font-mono text-[9px] text-[#6F7976] truncate">
                {userRole}
              </span>
            </div>
          </div>

          <div className="space-y-0.5 pt-1 border-t border-[#E2E2E5]">
            <Link
              to="/settings"
              className="flex items-center gap-2 px-3 py-1.5 font-body text-xs text-[#3F4946] hover:text-[#00453D] hover:bg-[#F0F5FA] rounded-md transition-colors"
            >
              <span>⚙️</span>
              <span>Settings</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-1.5 font-body text-xs text-[#BA1A1A] hover:bg-rose-50 rounded-md transition-colors text-left"
            >
              <span>🚪</span>
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Body */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Admin Top Bar Header */}
        <header className="sticky top-0 z-20 h-13 border-b border-[#E2E2E5] bg-[#FFFFFF] px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Mobile drawer toggle */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden text-[#5D5E61] hover:text-[#0B1C30]"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>

            <span className="font-mono text-xs text-[#6F7976]">
              Marketplace /{" "}
              <strong className="text-[#00453D]">Auctions</strong>
            </span>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              className="text-[#5D5E61] hover:text-[#0B1C30] p-1"
            >
              <SearchIcon width={16} height={16} />
            </button>

            <button
              type="button"
              className="relative text-[#5D5E61] hover:text-[#0B1C30] p-1"
            >
              <BellIcon width={16} height={16} />

              <span className="absolute top-0 right-0 flex h-3 w-3 items-center justify-center rounded-full bg-[#BA1A1A] text-[8px] font-bold text-white">
                3
              </span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2 font-body text-xs text-[#0B1C30] hover:text-[#00453D]"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#00453D] font-mono text-xs font-bold text-white uppercase">
                  {userName[0]}
                </div>

                <ChevronDownIcon
                  width={11}
                  height={11}
                  className="text-[#6F7976]"
                />
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-lg border border-[#BEC9C5] bg-[#FFFFFF] py-1 shadow-md z-50">
                  <div className="px-3 py-1.5 border-b border-[#E2E2E5]">
                    <p className="font-body text-xs font-semibold text-[#0B1C30] truncate">
                      {userName}
                    </p>

                    <p className="font-mono text-[10px] text-[#6F7976] uppercase">
                      {userRole}
                    </p>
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
        <main className="flex-1 p-4 sm:p-6 max-w-[1280px] w-full mx-auto space-y-6">
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />

          <div className="relative flex w-[230px] flex-col justify-between border-r border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-xl z-50">
            <div className="space-y-4 overflow-y-auto no-scrollbar">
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
                  className="text-[#6F7976] hover:text-[#0B1C30] font-bold"
                >
                  &times;
                </button>
              </div>

              <div className="space-y-4">
                {visibleAdminNavGroups.map((group) => (
                  <div key={group.group} className="space-y-1">
                    <span className="block px-2 font-mono text-[9px] font-bold text-[#6F7976] uppercase">
                      {group.group}
                    </span>

                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.key;

                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => handleNavClick(item.key)}
                          className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg font-body text-xs transition-colors ${
                            isActive
                              ? "bg-[#00453D] text-white font-bold"
                              : "text-[#3F4946] hover:text-[#00453D]"
                          }`}
                        >
                          <Icon width={14} height={14} />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-[#E2E2E5] pt-3 space-y-1">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 font-body text-xs text-[#BA1A1A] hover:bg-rose-50 rounded-md"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}