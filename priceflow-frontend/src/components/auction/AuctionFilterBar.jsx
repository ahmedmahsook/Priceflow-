import React from "react";
import { SearchIcon, FilterIcon, GridIcon, ListIcon } from "../ui/icons";

export default function AuctionFilterBar({
  search,
  onSearchChange,
  activeStatus,
  onStatusChange,
  sortBy,
  onSortChange,
  viewMode = "grid",
  onViewModeChange = () => {},
  onClearFilters,
  hasActiveFilters,
}) {
  const statuses = [
    { key: "ALL", label: "All Auctions" },
    { key: "OPEN", label: "Live" },
    { key: "SCHEDULED", label: "Upcoming" },
    { key: "CLOSED", label: "Closed" },
    { key: "MATCHED", label: "Matched" },
  ];

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-4 shadow-sm">
      {/* Top Controls Row */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6F7976]" width={16} height={16} />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by Auction ID or Seller..."
            className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] pl-10 pr-4 py-2 font-body text-xs text-[#0B1C30] placeholder-[#6F7976] focus:border-[#005F54] focus:bg-white focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 font-body text-xs text-[#6F7976] hover:text-[#0B1C30]"
            >
              &times;
            </button>
          )}
        </div>

        {/* Sort & View Mode */}
        <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-3">
          <div className="flex items-center gap-2">
            <span className="font-body text-xs font-medium text-[#6F7976] whitespace-nowrap hidden md:inline">
              Sort by:
            </span>
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              className="rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3 py-2 font-body text-xs font-medium text-[#0B1C30] focus:border-[#005F54] focus:bg-white focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="closing-soon">Closing Soonest</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>

          <div className="flex items-center rounded-md border border-[#BEC9C5] bg-[#F8F9FF] p-0.5">
            <button
              type="button"
              onClick={() => onViewModeChange("grid")}
              className={`p-1.5 rounded text-xs transition-colors ${
                viewMode === "grid"
                  ? "bg-white text-[#00453D] font-bold shadow-sm"
                  : "text-[#6F7976] hover:text-[#0B1C30]"
              }`}
              title="Grid View"
            >
              <GridIcon width={16} height={16} />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("table")}
              className={`p-1.5 rounded text-xs transition-colors ${
                viewMode === "table"
                  ? "bg-white text-[#00453D] font-bold shadow-sm"
                  : "text-[#6F7976] hover:text-[#0B1C30]"
              }`}
              title="Table View"
            >
              <ListIcon width={16} height={16} />
            </button>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="font-body text-xs font-semibold text-[#BA1A1A] underline hover:text-[#93000A]"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-[#E2E2E5] no-scrollbar">
        <span className="font-body text-xs font-medium text-[#6F7976] mr-1 flex items-center gap-1">
          <FilterIcon width={12} height={12} /> Status:
        </span>
        {statuses.map((tab) => {
          const isActive = activeStatus === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onStatusChange(tab.key)}
              className={`whitespace-nowrap px-3 py-1 font-body text-xs font-medium rounded-full transition-all ${
                isActive
                  ? "bg-[#00453D] text-white font-semibold"
                  : "bg-[#EFF4FF] text-[#3F4946] hover:bg-[#E5EEFF]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
