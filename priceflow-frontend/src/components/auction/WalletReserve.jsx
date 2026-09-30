import React from "react";
import { Link } from "react-router-dom";
import { CreditCardIcon } from "../ui/icons";
import { formatCurrency } from "../../utils/formatters";

export default function WalletReserve({ wallet, user, minNextBid }) {
  const availableBalance = wallet?.available_balance != null ? Number(wallet.available_balance) : 0;
  const isSufficient = !user || availableBalance >= (minNextBid || 0);

  return (
    <div className="rounded-xl border border-[#DCE9FF] bg-[#F4F8FF] p-5 shadow-xs space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E0ECFF] text-[#005F54]">
            <CreditCardIcon width={18} height={18} className="text-[#00453D]" />
          </div>
          <div>
            <span className="block font-mono text-[10px] font-bold text-[#64748B] uppercase tracking-wider">
              AVAILABLE WALLET BALANCE
            </span>
            <div className="font-mono text-xl sm:text-2xl font-bold text-[#0B1C30]">
              {user ? formatCurrency(availableBalance) : "₹0.00"}
            </div>
          </div>
        </div>

        <Link
          to="/wallet"
          className="rounded-md border border-[#C6D8FF] bg-white px-3 py-1 font-body text-xs font-semibold text-[#00453D] hover:bg-[#EBF2FF] transition-colors shadow-2xs"
        >
          Top Up
        </Link>
      </div>

      <div className="flex items-center gap-1.5 pt-1 font-body text-xs">
        {user ? (
          isSufficient ? (
            <p className="text-[#334155] text-[11px] flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]"></span>
              <span>Available balance is sufficient for the next minimum bid ({formatCurrency(minNextBid)}).</span>
            </p>
          ) : (
            <p className="text-amber-700 text-[11px] flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
              <span>Insufficient balance for minimum bid ({formatCurrency(minNextBid)}). Please top up.</span>
            </p>
          )
        ) : (
          <p className="text-[#64748B] text-[11px] flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#94A3B8]"></span>
            <span>Sign in to view your available wallet balance.</span>
          </p>
        )}
      </div>

      <p className="text-[11px] text-[#64748B] font-body border-t border-[#DCE9FF]/60 pt-2">
        Your bid amount is temporarily held from your wallet when a bid is placed.
      </p>
    </div>
  );
}
