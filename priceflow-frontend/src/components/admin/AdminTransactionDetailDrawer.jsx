import React, { useEffect } from "react";
import { formatCurrency, formatDate } from "../../utils/formatters";
import { ShieldCheckIcon, ExternalLinkIcon } from "../ui/icons";

export default function AdminTransactionDetailDrawer({ transaction, isOpen, onClose, onNavigateEntity }) {
  // ESC key listener & body scroll lock
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen || !transaction) return null;

  const rawTxnId = transaction.id || transaction.transaction_id || "";
  const formattedTxnId = rawTxnId ? (rawTxnId.startsWith("TXN-") ? rawTxnId : `TXN-${rawTxnId}`) : "—";
  const type = transaction.type ? String(transaction.type).toUpperCase() : "—";
  const status = transaction.status ? String(transaction.status).toUpperCase() : "—";
  const amount = Number(transaction.amount || 0);
  const reference = transaction.reference || transaction.reference_id || "—";
  const createdAtFormatted = transaction.created_at ? formatDate(transaction.created_at) : "—";
  const userName = transaction.user_name || (type === "PLATFORM_FEE" && !transaction.user_id ? "System Treasury" : "—");
  const userId = transaction.user_id || (type === "PLATFORM_FEE" && !transaction.user_name ? "System Treasury" : "—");

  // Determine type badge color
  const getTypeBadgeStyle = (t) => {
    switch (t) {
      case "WALLET_RECHARGE":
        return "bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]";
      case "BID_HOLD":
      case "ESCROW_DEDUCT":
        return "bg-[#FFF8E6] text-[#B45309] border border-[#FDE68A]";
      case "HOLD_RELEASE":
        return "bg-[#F0F5FA] text-[#005F54] border border-[#CBD5E1]";
      case "SELLER_PAYOUT":
        return "bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]";
      case "PLATFORM_FEE":
        return "bg-[#EFF4FF] text-[#1E40AF] border border-[#BFDBFE]";
      case "REFUND":
        return "bg-[#FDF2F2] text-[#BA1A1A] border border-[#F8B4B4]";
      default:
        return "bg-[#F8F9FF] text-[#6F7976] border border-[#E2E2E5]";
    }
  };

  // Type-aware display description for amount card
  const getTransactionDescription = (t) => {
    switch (t) {
      case "PLATFORM_FEE":
        return "Platform fee recorded";
      case "SELLER_PAYOUT":
        return "Seller payout recorded";
      case "WALLET_RECHARGE":
        return "Wallet recharge recorded";
      case "BID_HOLD":
        return "Bid funds held";
      case "HOLD_RELEASE":
        return "Bid hold released";
      case "ESCROW_DEDUCT":
        return "Escrow funds deducted";
      case "REFUND":
        return "Buyer refund recorded";
      default:
        return "Transaction recorded";
    }
  };

  // Transaction flow mapping
  const getTransactionFlow = (t) => {
    switch (t) {
      case "WALLET_RECHARGE":
        return { source: "External Payment", destination: "User Wallet" };
      case "BID_HOLD":
        return { source: "User Wallet", destination: "Auction Hold" };
      case "HOLD_RELEASE":
        return { source: "Auction Hold", destination: "User Wallet" };
      case "ESCROW_DEDUCT":
        return { source: "User Wallet", destination: "Escrow / Settlement" };
      case "SELLER_PAYOUT":
        return { source: "Escrow / Platform Funds", destination: "Seller Wallet" };
      case "PLATFORM_FEE":
        return { source: "Escrow / Platform Funds", destination: "Platform Wallet" };
      case "REFUND":
        return { source: "Escrow / Protected Funds", destination: "Buyer Wallet" };
      default:
        return { source: "—", destination: "—" };
    }
  };

  const flow = getTransactionFlow(type);

  return (
    <div className="fixed inset-0 z-50 flex justify-end transition-opacity duration-300">
      {/* 1. Backdrop Overlay */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* 2. Slide-In Right Panel */}
      <div className="relative z-10 flex h-full w-full max-w-lg sm:max-w-xl md:max-w-[580px] flex-col bg-white shadow-2xl transition-transform duration-300 font-body overflow-y-auto border-l border-[#E2E2E5]">
        
        {/* DRAWER TOP HEADER */}
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E2E2E5] bg-white/95 px-6 py-4 backdrop-blur-md">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-base font-extrabold text-[#00453D]">
                {formattedTxnId}
              </span>
              
              {/* Transaction Type Badge */}
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase tracking-wider ${getTypeBadgeStyle(type)}`}>
                {type.replace(/_/g, " ")}
              </span>

              {/* Status Badge */}
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider bg-[#EBF7F5] text-[#00453D] border border-[#C6E4DF]">
                {status !== "—" && <span className="h-1.5 w-1.5 rounded-full bg-[#00453D]"></span>}
                {status}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#5D5E61] mt-1 font-body">
              <span>{transaction.created_at ? `Executed on ${createdAtFormatted}` : "Execution date: —"}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E2E5] bg-[#F8F9FF] text-[#5D5E61] hover:bg-[#E2E8F0] hover:text-[#0B1C30] transition-colors"
            aria-label="Close drawer"
          >
            ✕
          </button>
        </div>

        {/* DRAWER BODY CONTENT */}
        <div className="p-6 space-y-5 text-xs text-[#3F4946]">

          {/* GROSS TRANSFER AMOUNT CARD */}
          <div className="rounded-xl border border-[#E2E2E5] bg-[#F8F9FF] p-5 text-center space-y-1">
            <span className="font-mono text-[10px] font-bold text-[#6F7976] uppercase tracking-wider block">
              GROSS LEDGER EFFECT
            </span>
            <div className="font-mono text-3xl font-extrabold text-[#0B1C30]">
              {formatCurrency(amount)}
            </div>
            <span className="font-body text-[11px] text-[#005F54] font-semibold">
              {getTransactionDescription(type)}
            </span>
          </div>

          {/* TRANSACTION METADATA CARD */}
          <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 space-y-3 shadow-xs">
            <h4 className="font-heading font-bold text-xs text-[#0B1C30] border-b border-[#E2E2E5] pb-2">
              Transaction Parameters
            </h4>

            <div className="space-y-2.5 text-xs font-body">
              <div className="flex justify-between items-center">
                <span className="text-[#5D5E61]">Transaction ID:</span>
                <span className="font-mono font-bold text-[#00453D]">{formattedTxnId}</span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-[#5D5E61]">Account / Party:</span>
                <div className="text-right">
                  <span className="font-bold text-[#0B1C30] block">{userName}</span>
                  {userId !== "—" && userId !== userName && (
                    <span className="font-mono text-[10px] text-[#6F7976] block">{userId}</span>
                  )}
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-[#5D5E61]">Transaction Type:</span>
                <span className="font-mono font-bold text-[#0B1C30]">{type}</span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-[#5D5E61]">Reference ID:</span>
                <span className="font-mono font-bold text-[#00453D] text-[11px] bg-[#F0F5FA] px-2 py-0.5 rounded border border-[#E2E8F0]">
                  {reference}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-[#5D5E61]">Execution Status:</span>
                <span className="font-mono font-bold text-[#00453D]">{status}</span>
              </div>
            </div>
          </div>

          {/* TRANSACTION FLOW CARD */}
          <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-2">
              <h4 className="font-heading font-bold text-xs text-[#0B1C30]">Transaction Flow</h4>
              <ShieldCheckIcon width={16} height={16} className="text-[#00453D]" />
            </div>

            <div className="space-y-2 text-xs font-body">
              <div className="flex justify-between text-[#3F4946]">
                <span className="text-[#5D5E61]">Source:</span>
                <span className="font-mono font-bold text-[#0B1C30]">
                  {flow.source}
                </span>
              </div>
              <div className="flex justify-between text-[#3F4946]">
                <span className="text-[#5D5E61]">Destination:</span>
                <span className="font-mono font-bold text-[#00453D]">
                  {flow.destination}
                </span>
              </div>
            </div>
          </div>

          {/* RELATED ENTITIES & ACTIONS */}
          <div className="rounded-xl border border-[#E2E2E5] bg-white p-4 space-y-3 shadow-xs">
            <h4 className="font-heading font-bold text-xs text-[#0B1C30] border-b border-[#E2E2E5] pb-2">
              Related Entity Links
            </h4>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => onNavigateEntity && onNavigateEntity("orders")}
                className="rounded-lg border border-[#E2E2E5] bg-[#F8F9FF] p-2.5 font-mono text-xs font-bold text-[#00453D] hover:bg-[#EBF7F5] transition-colors flex items-center justify-between"
              >
                <span>View Order Details</span>
                <ExternalLinkIcon width={13} height={13} />
              </button>

              <button
                type="button"
                onClick={() => onNavigateEntity && onNavigateEntity("escrow")}
                className="rounded-lg border border-[#E2E2E5] bg-[#F8F9FF] p-2.5 font-mono text-xs font-bold text-[#00453D] hover:bg-[#EBF7F5] transition-colors flex items-center justify-between"
              >
                <span>View Escrow Record</span>
                <ExternalLinkIcon width={13} height={13} />
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
