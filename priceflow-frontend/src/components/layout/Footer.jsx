import React from "react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-[#E2E8F0] bg-[#FFFFFF] py-8 font-body text-xs text-[#64748B]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 space-y-6">
        {/* Top Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="font-heading font-extrabold text-[#0B1C30] text-sm tracking-tight uppercase">
              PRICEFLOW
            </span>
            <p className="mt-1 text-xs text-[#64748B]">
              Real-time auctions. Transparent price discovery.
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#0B1C30]">
            <Link to="/auctions" className="hover:text-[#00453D] transition-colors">
              Auctions
            </Link>
            <a href="/#how-it-works" className="hover:text-[#00453D] transition-colors">
              How It Works
            </a>
            <Link to="/login" className="hover:text-[#00453D] transition-colors">
              Login
            </Link>
            <Link to="/signup" className="hover:text-[#00453D] transition-colors">
              Create Account
            </Link>
          </nav>
        </div>

        {/* Divider */}
        <div className="border-t border-[#E2E8F0]" />

        {/* Bottom Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-mono text-[11px] text-[#94A3B8]">
          <div>
            &copy; 2026 PriceFlow Inc. All rights reserved.
          </div>
          <div className="font-bold tracking-widest text-[#64748B] uppercase text-[10px]">
            INSTITUTIONAL GRADE BIDDING
          </div>
        </div>
      </div>
    </footer>
  );
}

