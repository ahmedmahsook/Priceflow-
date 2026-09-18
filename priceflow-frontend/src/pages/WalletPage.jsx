import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { getWallet, getActiveHolds, getTransactions } from "../api/wallet";
import { getAuctions, getTopBid } from "../api/auctions";
import { formatCurrency, formatDate, shortId } from "../utils/formatters";
import {
  InfoIcon,
  LockIcon,
  UnlockIcon,
  PlusIcon,
  MinusIcon,
  ArrowRightIcon,
  ShieldCheckIcon,
  CheckCircleIcon,
  WatchIcon,
  ChairIcon,
  AlertCircleIcon,
  WalletIcon,
} from "../components/ui/icons";

function HoldThumbnail({ itemTitle, imageUrl }) {
  const [error, setError] = useState(false);

  if (imageUrl && !error) {
    return (
      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#E2E2E5] bg-[#F8F9FF]">
        <img
          key={imageUrl}
          src={imageUrl}
          alt={itemTitle || "Auction"}
          onError={() => setError(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  // Fallback icons based on title or ID
  const lowerTitle = (itemTitle || "").toLowerCase();
  let IconComponent;
  if (lowerTitle.includes("suite") || lowerTitle.includes("chair") || lowerTitle.includes("office") || lowerTitle.includes("desk")) {
    IconComponent = ChairIcon;
  } else if (lowerTitle.includes("watch") || lowerTitle.includes("clock")) {
    IconComponent = WatchIcon;
  } else {
    IconComponent = WalletIcon;
  }

  return (
    <div className="h-10 w-10 shrink-0 rounded-lg bg-[#EFF4FF] text-[#00453D] flex items-center justify-center font-bold">
      <IconComponent width={18} height={18} />
    </div>
  );
}

export default function WalletPage() {
  const { user } = useAuth();

  const [wallet, setWallet] = useState({ available_balance: 0, held_balance: 0 });
  const [holds, setHolds] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [auctionMap, setAuctionMap] = useState({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modal states: null | 'add_money' | 'withdraw' | 'held_info' | 'all_transactions'
  const [activeModal, setActiveModal] = useState(null);

  // Pagination for transactions modal
  const [modalTxList, setModalTxList] = useState([]);
  const [txOffset, setTxOffset] = useState(0);
  const [txLoading, setTxLoading] = useState(false);
  const limit = 20;

  useEffect(() => {
    let cancelled = false;

    async function loadWalletData() {
      setLoading(true);
      setError(null);

      try {
        // Fetch wallet, holds, and transactions in parallel
        const [walletRes, holdsRes, txRes] = await Promise.allSettled([
          getWallet(),
          getActiveHolds(),
          getTransactions(20, 0),
        ]);

        if (cancelled) return;

        let hasError = false;

        // Parse wallet
        if (walletRes.status === "fulfilled" && walletRes.value?.data) {
          const data = walletRes.value.data;
          const walletObj = data.wallet || data;
          setWallet({
            available_balance: Number(walletObj.available_balance ?? walletObj.availableBalance ?? 0),
            held_balance: Number(walletObj.held_balance ?? walletObj.heldBalance ?? 0),
          });
        } else {
          hasError = true;
        }

        // Parse holds
        if (holdsRes.status === "fulfilled" && holdsRes.value?.data) {
          const data = holdsRes.value.data;
          const holdsArray = data.holds || (Array.isArray(data) ? data : []);
          setHolds(holdsArray);
        }

        // Parse transactions
        if (txRes.status === "fulfilled" && txRes.value?.data) {
          const data = txRes.value.data;
          const txArray = data.transactions || (Array.isArray(data) ? data : []);
          setTransactions(txArray);
        }

        if (hasError && walletRes.status === "rejected") {
          setError("Unable to load wallet information. Please check your connection and try again.");
        }

        // Attempt to resolve auction details for holds/transactions
        try {
          const auctionsRes = await getAuctions();
          if (!cancelled && Array.isArray(auctionsRes.data)) {
            const map = {};
            for (const auc of auctionsRes.data) {
              map[auc.id] = auc;
              try {
                const topRes = await getTopBid(auc.id);
                if (topRes.data?.id) {
                  map[`bid:${topRes.data.id}`] = auc;
                }
              } catch {
                // ignore top bid fetch error
              }
            }
            setAuctionMap(map);
          }
        } catch {
          // non-critical enrichment error
        }

      } catch {
        if (!cancelled) {
          setError("Failed to fetch wallet information. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    if (user) {
      loadWalletData();
    }

    return () => {
      cancelled = true;
    };
  }, [user]);

  // Handle transaction pagination modal fetch
  async function loadModalTransactions(offsetVal) {
    setTxLoading(true);
    try {
      const res = await getTransactions(limit, offsetVal);
      const data = res.data;
      const txArray = data.transactions || (Array.isArray(data) ? data : []);
      setModalTxList(txArray);
      setTxOffset(offsetVal);
    } catch {
      // error fetching tx list
    } finally {
      setTxLoading(false);
    }
  }

  function openTransactionsModal() {
    setModalTxList(transactions);
    setTxOffset(0);
    setActiveModal("all_transactions");
  }

  const availableBalance = wallet.available_balance || 0;
  const heldBalance = wallet.held_balance || 0;
  const totalBalance = availableBalance + heldBalance;

  // Helper to parse reference_id bid info
  function getHoldDetails(hold) {
    const refId = hold.reference_id || hold.referenceId || "";
    let bidId = "";
    if (refId.startsWith("bid:")) {
      const parts = refId.split(":");
      bidId = parts[1] || "";
    }

    // Try resolving auction from auctionMap
    const matchedAuction = auctionMap[`bid:${bidId}`] || (bidId ? auctionMap[bidId] : null);

    let title = matchedAuction?.title || (bidId ? `Auction Bid (#${shortId(bidId, 6)})` : "Active Bid Reservation");
    let imageUrl = matchedAuction?.image_url || null;

    return {
      title,
      imageUrl,
      bidId,
    };
  }

  // Helper to format transaction type
  function formatTxType(type) {
    const t = (type || "").toUpperCase();
    switch (t) {
      case "DEPOSIT":
        return {
          label: "Deposit",
          sign: "+",
          colorClass: "text-[#00453D]",
          bgClass: "bg-[#E6F4F1] text-[#00453D]",
          icon: <PlusIcon width={14} height={14} />,
        };
      case "HOLD":
        return {
          label: "Bid Reservation",
          sign: "-",
          colorClass: "text-[#0B1C30]",
          bgClass: "bg-[#F0F4FF] text-[#0B1C30]",
          icon: <LockIcon width={14} height={14} />,
        };
      case "RELEASE":
        return {
          label: "Bid Release",
          sign: "+",
          colorClass: "text-[#00453D]",
          bgClass: "bg-[#E6F4F1] text-[#00453D]",
          icon: <UnlockIcon width={14} height={14} />,
        };
      case "DEDUCT":
        return {
          label: "Payment / Deduction",
          sign: "-",
          colorClass: "text-[#BA1A1A]",
          bgClass: "bg-rose-50 text-[#BA1A1A]",
          icon: <MinusIcon width={14} height={14} />,
        };
      case "REFUND":
        return {
          label: "Refund",
          sign: "+",
          colorClass: "text-[#00453D]",
          bgClass: "bg-[#E6F4F1] text-[#00453D]",
          icon: <PlusIcon width={14} height={14} />,
        };
      default:
        return {
          label: type || "Transaction",
          sign: "",
          colorClass: "text-[#3F4946]",
          bgClass: "bg-gray-100 text-[#3F4946]",
          icon: <WalletIcon width={14} height={14} />,
        };
    }
  }

  // Parse transaction reference text
  function formatTxReference(tx) {
    const refId = tx.reference_id || tx.referenceId || "";
    if (!refId) return "(Standard Ledger Entry)";
    if (refId.startsWith("bid:")) {
      const parts = refId.split(":");
      const bidId = parts[1] || "";
      const matchedAuction = auctionMap[`bid:${bidId}`] || auctionMap[bidId];
      if (matchedAuction) {
        return `(${matchedAuction.title})`;
      }
      return `(Bid #${shortId(bidId, 6)})`;
    }
    return `(Ref: ${shortId(refId, 8)})`;
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 space-y-8 font-body">
      {/* Page Header */}
      <div>
        <h1 className="font-heading text-3xl font-extrabold text-[#0B1C30] tracking-tight">
          Wallet
        </h1>
        <p className="font-body text-sm text-[#5D5E61] mt-1 font-medium">
          Manage your available funds and money reserved for active bids.
        </p>
      </div>

      {/* Unauthenticated Banner */}
      {!user && (
        <div className="rounded-xl border border-[#BEC9C5] bg-[#E5EEFF] p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-[#0B1C30]">
            Please sign in to access your PriceFlow wallet.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center rounded-md bg-[#00453D] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#003630] transition-colors"
          >
            Sign In Now
          </Link>
        </div>
      )}

      {/* Error State */}
      {error && user && (
        <div className="rounded-xl border border-[#FFDAD6] bg-[#FFEDEA] p-4 text-[#BA1A1A] flex items-center justify-between">
          <div className="flex items-center gap-3 text-xs font-medium">
            <AlertCircleIcon width={18} height={18} className="shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-md bg-[#BA1A1A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#93000A] transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && user && (
        <div className="space-y-6 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 rounded-xl border border-[#E2E2E5] bg-white p-5 space-y-4">
                <div className="h-4 w-28 bg-gray-200 rounded"></div>
                <div className="h-8 w-36 bg-gray-200 rounded"></div>
                <div className="h-4 w-48 bg-gray-200 rounded"></div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 h-64 rounded-xl border border-[#E2E2E5] bg-white p-5"></div>
            <div className="lg:col-span-5 h-64 rounded-xl border border-[#E2E2E5] bg-white p-5"></div>
          </div>
        </div>
      )}

      {/* Main Content when loaded */}
      {!loading && user && (
        <>
          {/* BALANCE CARDS (3-GRID) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Card 1: Available Balance (Highlighted) */}
            <div className="rounded-xl border-2 border-[#00453D] bg-white p-5 shadow-xs flex flex-col justify-between transition-all hover:shadow-md">
              <div>
                <div className="text-[11px] font-bold text-[#5D5E61] tracking-wider uppercase font-mono">
                  AVAILABLE BALANCE
                </div>
                <div className="font-heading text-3xl font-extrabold text-[#0B1C30] tracking-tight mt-1">
                  {formatCurrency(availableBalance)}
                </div>
                <div className="text-xs text-[#5D5E61] mt-1 mb-4 font-medium">
                  Available for bidding or withdrawal
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveModal("add_money")}
                    className="flex-1 bg-[#00453D] hover:bg-[#003630] text-white text-xs font-semibold py-2 px-3 rounded-md transition-colors text-center cursor-pointer shadow-xs"
                  >
                    + Add Money
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModal("withdraw")}
                    className="flex-1 border border-[#00453D] text-[#00453D] hover:bg-[#EFF4FF] text-xs font-semibold py-2 px-3 rounded-md transition-colors text-center cursor-pointer"
                  >
                    Withdraw
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E2E5] text-[11px] text-[#6F7976] mt-4 font-mono">
                Maximum withdrawable: {formatCurrency(availableBalance)}
              </div>
            </div>

            {/* Card 2: Held Balance */}
            <div className="rounded-xl border border-[#E2E2E5] bg-white p-5 shadow-xs flex flex-col justify-between transition-all hover:shadow-md">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#5D5E61] tracking-wider uppercase font-mono">
                    HELD BALANCE
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveModal("held_info")}
                    className="text-[#6F7976] hover:text-[#00453D] p-1 transition-colors cursor-pointer"
                    title="Information about held funds"
                  >
                    <InfoIcon width={16} height={16} />
                  </button>
                </div>
                <div className="font-heading text-3xl font-extrabold text-[#0B1C30] tracking-tight mt-1">
                  {formatCurrency(heldBalance)}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E2E5] text-[11px] text-[#6F7976] mt-4 font-mono">
                Reserved for active bids
              </div>
            </div>

            {/* Card 3: Total Balance */}
            <div className="rounded-xl border border-[#E2E2E5] bg-white p-5 shadow-xs flex flex-col justify-between transition-all hover:shadow-md">
              <div>
                <div className="text-[11px] font-bold text-[#5D5E61] tracking-wider uppercase font-mono">
                  TOTAL BALANCE
                </div>
                <div className="font-heading text-3xl font-extrabold text-[#0B1C30] tracking-tight mt-1">
                  {formatCurrency(totalBalance)}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E2E5] text-[11px] text-[#6F7976] mt-4 font-mono">
                Available + Held
              </div>
            </div>
          </div>

          {/* TWO COLUMN DASHBOARD SECTION */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* LEFT COLUMN (7 Cols) */}
            <div className="lg:col-span-7 space-y-6">
              {/* SECTION: FUNDS ON HOLD */}
              <div className="rounded-xl border border-[#E2E2E5] bg-white p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-3">
                  <div>
                    <h2 className="font-heading text-lg font-bold text-[#0B1C30]">
                      Funds on Hold
                    </h2>
                    <p className="text-xs text-[#6F7976] mt-0.5">
                      Money currently reserved for active bids.
                    </p>
                  </div>
                  {holds.length > 0 && (
                    <Link
                      to="/bids"
                      className="text-xs font-bold text-[#00453D] hover:underline flex items-center gap-1"
                    >
                      VIEW ALL <ArrowRightIcon width={12} height={12} />
                    </Link>
                  )}
                </div>

                {holds.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#6F7976] bg-[#F8F9FF] rounded-lg border border-dashed border-[#E2E2E5] space-y-2">
                    <p className="font-semibold text-[#0B1C30]">No funds are currently held.</p>
                    <p>When you place bids on active auctions, your reserved amounts will appear here.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {holds.map((hold, idx) => {
                      const details = getHoldDetails(hold);
                      const amount = hold.amount || 0;
                      return (
                        <div
                          key={hold.id || idx}
                          className="flex items-center justify-between p-3.5 rounded-lg border border-[#E2E2E5] hover:bg-[#F8F9FF] transition-colors"
                        >
                          <div className="flex items-center gap-3.5">
                            <HoldThumbnail
                              itemTitle={details.title}
                              imageUrl={details.imageUrl}
                            />
                            <div>
                              <div className="font-semibold text-xs text-[#0B1C30] flex items-center gap-2">
                                <span>{details.title}</span>
                                <span className="bg-emerald-50 text-emerald-700 font-mono text-[10px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">
                                  WINNING
                                </span>
                              </div>
                              <div className="text-[11px] text-[#5D5E61] font-mono mt-0.5">
                                Bid: {formatCurrency(amount)}
                              </div>
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="font-mono font-extrabold text-xs text-[#0B1C30]">
                              {formatCurrency(amount)}
                            </div>
                            <span className="text-[10px] font-mono font-bold text-[#6F7976] tracking-wider uppercase block">
                              HELD
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* SECTION: RECENT ACTIVITY */}
              <div className="rounded-xl border border-[#E2E2E5] bg-white p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-3">
                  <h2 className="font-heading text-lg font-bold text-[#0B1C30]">
                    Recent Activity
                  </h2>
                  <button
                    type="button"
                    onClick={openTransactionsModal}
                    className="text-xs font-bold text-[#00453D] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    VIEW ALL TRANSACTIONS <ArrowRightIcon width={12} height={12} />
                  </button>
                </div>

                {transactions.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#6F7976] bg-[#F8F9FF] rounded-lg border border-dashed border-[#E2E2E5]">
                    No recent transaction history recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E2E5]">
                    {transactions.slice(0, 6).map((tx, idx) => {
                      const txType = formatTxType(tx.type);
                      const refText = formatTxReference(tx);
                      const amount = tx.amount || 0;

                      return (
                        <div
                          key={tx.id || idx}
                          className="flex items-center justify-between py-3 px-1 hover:bg-[#F8F9FF] rounded transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${txType.bgClass}`}>
                              {txType.icon}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-xs text-[#0B1C30]">
                                  {txType.label}
                                </span>
                                <span className="text-xs text-[#6F7976] font-mono">
                                  {refText}
                                </span>
                              </div>
                              <div className="text-[10px] text-[#6F7976] font-mono mt-0.5">
                                {formatDate(tx.created_at || tx.createdAt)}
                              </div>
                            </div>
                          </div>

                          <div className={`font-mono font-bold text-xs ${txType.colorClass}`}>
                            {txType.sign}
                            {formatCurrency(amount)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN (5 Cols) */}
            <div className="lg:col-span-5 space-y-6">
              {/* HOW YOUR WALLET WORKS */}
              <div className="rounded-xl border border-[#D0E2FF] bg-[#F0F4FF] p-6 space-y-5 shadow-xs">
                <h3 className="font-heading text-base font-bold text-[#0B1C30] border-b border-[#D0E2FF] pb-3">
                  How your wallet works
                </h3>

                <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#BEC9C5]">
                  {/* Step 1: Available */}
                  <div className="relative flex items-start gap-3">
                    <div className="absolute -left-6 top-0.5 h-5 w-5 rounded-full bg-[#00453D] text-white flex items-center justify-center text-[10px]">
                      <CheckCircleIcon width={12} height={12} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#0B1C30] tracking-wide uppercase font-mono">
                        AVAILABLE
                      </div>
                      <p className="text-xs text-[#5D5E61] mt-0.5">
                        Funds ready to use for bidding or withdrawal.
                      </p>
                    </div>
                  </div>

                  {/* Step 2: Bid Accepted */}
                  <div className="relative flex items-start gap-3">
                    <div className="absolute -left-6 top-0.5 h-5 w-5 rounded-full border-2 border-[#00453D] bg-white flex items-center justify-center"></div>
                    <div>
                      <div className="text-xs font-bold text-[#0B1C30] tracking-wide uppercase font-mono">
                        BID ACCEPTED
                      </div>
                      <p className="text-xs text-[#5D5E61] mt-0.5">
                        You place a competitive bid on an item.
                      </p>
                    </div>
                  </div>

                  {/* Step 3: Held */}
                  <div className="relative flex items-start gap-3">
                    <div className="absolute -left-6 top-0.5 h-5 w-5 rounded-full border-2 border-[#00453D] bg-white flex items-center justify-center"></div>
                    <div>
                      <div className="text-xs font-bold text-[#0B1C30] tracking-wide uppercase font-mono">
                        HELD
                      </div>
                      <p className="text-xs text-[#5D5E61] mt-0.5">
                        Bid amount is temporarily locked in held balance.
                      </p>
                    </div>
                  </div>

                  {/* Step 4: Lose / Win */}
                  <div className="relative flex items-start gap-3">
                    <div className="absolute -left-6 top-0.5 h-5 w-5 rounded-full border-2 border-[#00453D] bg-white flex items-center justify-center"></div>
                    <div>
                      <div className="text-xs font-bold text-[#0B1C30] tracking-wide uppercase font-mono">
                        LOSE / WIN
                      </div>
                      <p className="text-xs text-[#5D5E61] mt-0.5">
                        Auction concludes and final bid positions are matched.
                      </p>
                    </div>
                  </div>

                  {/* Step 5: Available / Settlement */}
                  <div className="relative flex items-start gap-3">
                    <div className="absolute -left-6 top-0.5 h-5 w-5 rounded-full bg-[#00453D] text-white flex items-center justify-center text-[10px]">
                      <CheckCircleIcon width={12} height={12} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#0B1C30] tracking-wide uppercase font-mono">
                        AVAILABLE / SETTLEMENT
                      </div>
                      <p className="text-xs text-[#5D5E61] mt-0.5">
                        Held funds are released if outbid/lost, or protected and moved through Escrow/Settlement if won.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* WALLET SAFETY & TRUST */}
              <div className="rounded-xl border border-[#E2E2E5] bg-white p-5 shadow-xs flex items-start gap-3.5">
                <ShieldCheckIcon width={22} height={22} className="text-[#00453D] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-mono font-bold text-[#0B1C30] tracking-wider uppercase">
                    WALLET SAFETY & TRUST
                  </div>
                  <p className="text-xs text-[#5D5E61] mt-1 leading-relaxed">
                    Every movement is recorded in a secure, immutable ledger ensuring total transparency and security for your funds.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* MODALS */}

      {/* Add Money Modal */}
      {activeModal === "add_money" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-4 font-body animate-in fade-in zoom-in duration-150">
            <div className="flex items-center gap-3 text-[#00453D]">
              <WalletIcon width={24} height={24} />
              <h3 className="font-heading text-lg font-bold text-[#0B1C30]">
                Add Money to Wallet
              </h3>
            </div>
            <p className="text-xs text-[#5D5E61] leading-relaxed">
              Online payment gateway integration (UPI, NetBanking, Credit/Debit Cards) is currently coming soon in the upcoming production release.
            </p>
            <div className="rounded-lg bg-[#EFF4FF] p-3 text-xs text-[#00453D] font-mono">
              Notice: No dummy financial balances are generated on this test environment.
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-md bg-[#00453D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#003630] transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Withdraw Modal */}
      {activeModal === "withdraw" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-4 font-body animate-in fade-in zoom-in duration-150">
            <div className="flex items-center gap-3 text-[#0B1C30]">
              <WalletIcon width={24} height={24} />
              <h3 className="font-heading text-lg font-bold text-[#0B1C30]">
                Withdrawal Feature
              </h3>
            </div>
            <p className="text-xs text-[#5D5E61] leading-relaxed">
              Bank payout and withdrawal endpoints are currently coming soon. Your available balance of <strong className="text-[#0B1C30]">{formatCurrency(availableBalance)}</strong> is securely held in your ledger.
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-md border border-[#BEC9C5] bg-white px-4 py-2 text-xs font-semibold text-[#3F4946] hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Held Info Modal */}
      {activeModal === "held_info" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-4 font-body animate-in fade-in zoom-in duration-150">
            <div className="flex items-center gap-3 text-[#00453D]">
              <InfoIcon width={22} height={22} />
              <h3 className="font-heading text-lg font-bold text-[#0B1C30]">
                How Held Balance Works
              </h3>
            </div>
            <p className="text-xs text-[#5D5E61] leading-relaxed">
              When you place a bid on an active auction, PriceFlow temporarily reserves (holds) the bid amount in your wallet ledger to guarantee your bid.
            </p>
            <ul className="text-xs text-[#3F4946] space-y-2 font-medium list-disc pl-5">
              <li>If another bidder outbids you, your held funds are immediately released back to your Available Balance.</li>
              <li>If you win the auction, the held amount remains locked and proceeds safely through Escrow/Settlement.</li>
            </ul>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-md bg-[#00453D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#003630] transition-colors cursor-pointer"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}

      {/* All Transactions Modal */}
      {activeModal === "all_transactions" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl space-y-5 font-body max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#E2E2E5] pb-3 shrink-0">
              <h3 className="font-heading text-lg font-bold text-[#0B1C30]">
                Wallet Transaction History
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="text-[#6F7976] hover:text-[#0B1C30] text-sm font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Transactions List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {txLoading ? (
                <div className="py-12 text-center text-xs text-[#6F7976]">
                  Loading transactions…
                </div>
              ) : modalTxList.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#6F7976]">
                  No transactions found for this page.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E2E5]">
                  {modalTxList.map((tx, idx) => {
                    const txType = formatTxType(tx.type);
                    const refText = formatTxReference(tx);
                    const amount = tx.amount || 0;

                    return (
                      <div
                        key={tx.id || idx}
                        className="flex items-center justify-between py-3 px-2 hover:bg-[#F8F9FF] rounded transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${txType.bgClass}`}>
                            {txType.icon}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-xs text-[#0B1C30]">
                                {txType.label}
                              </span>
                              <span className="text-xs text-[#6F7976] font-mono">
                                {refText}
                              </span>
                            </div>
                            <div className="text-[10px] text-[#6F7976] font-mono mt-0.5">
                              {formatDate(tx.created_at || tx.createdAt)} • ID: {shortId(tx.id, 8)}
                            </div>
                          </div>
                        </div>

                        <div className={`font-mono font-bold text-xs ${txType.colorClass}`}>
                          {txType.sign}
                          {formatCurrency(amount)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pagination Controls */}
            <div className="flex items-center justify-between border-t border-[#E2E2E5] pt-3 shrink-0 text-xs font-mono">
              <button
                type="button"
                disabled={txOffset === 0 || txLoading}
                onClick={() => loadModalTransactions(Math.max(0, txOffset - limit))}
                className="rounded border border-[#BEC9C5] px-3 py-1.5 font-semibold text-[#3F4946] disabled:opacity-40 hover:bg-gray-50 cursor-pointer"
              >
                ← Previous
              </button>
              <span className="text-[#6F7976]">
                Offset: {txOffset} (Limit: {limit})
              </span>
              <button
                type="button"
                disabled={modalTxList.length < limit || txLoading}
                onClick={() => loadModalTransactions(txOffset + limit)}
                className="rounded border border-[#BEC9C5] px-3 py-1.5 font-semibold text-[#3F4946] disabled:opacity-40 hover:bg-gray-50 cursor-pointer"
              >
                Next →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
