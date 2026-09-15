import React from "react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-[#E2E2E5] bg-[#FFFFFF] py-8 font-body text-xs text-[#6F7976]">
      <div className="mx-auto flex max-w-[1280px] flex-col md:flex-row items-center justify-between gap-4 px-6">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded bg-[#00453D] font-heading text-white font-bold text-xs">
            P
          </div>
          <span className="font-heading font-semibold text-[#0B1C30]">PriceFlow</span>
          <span>&copy; {new Date().getFullYear()} Bid Gateway Engine</span>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-[#5D5E61]">
          <Link to="/" className="hover:text-[#00453D] transition-colors">Dashboard</Link>
          <Link to="/auctions" className="hover:text-[#00453D] transition-colors">Auctions</Link>
          <Link to="/matches" className="hover:text-[#00453D] transition-colors">Matches</Link>
          <Link to="/settings" className="hover:text-[#00453D] transition-colors">Settings</Link>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] text-[#005F54] bg-[#EFF4FF] px-3 py-1 rounded-md border border-[#E2E2E5]">
          <span className="h-2 w-2 rounded-full bg-[#005F54] animate-pulse"></span>
          Gateway Connected (http://localhost:8081)
        </div>
      </div>
    </footer>
  );
}
