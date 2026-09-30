import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { getOrders } from "../api/orders";
import StatusBadge from "../components/ui/StatusBadge";
import { ArrowRightIcon, AlertCircleIcon } from "../components/ui/icons";
import { formatDate, formatCurrency } from "../utils/formatters";

export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("BUYING"); // "BUYING" | "SELLING"

  const fetchOrdersData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getOrders();
      if (Array.isArray(res.data)) {
        setOrders(res.data);
      } else if (res.data && Array.isArray(res.data.orders)) {
        setOrders(res.data.orders);
      } else {
        setOrders([]);
      }
    } catch (err) {
      console.error("Error fetching orders:", err);
      setError("Something went wrong while loading your orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      fetchOrdersData();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading, fetchOrdersData]);

  const currentUserId = user?.id || user?.user_id;

  const buyingOrders = orders.filter(
    (order) => currentUserId && String(order.buyer_id) === String(currentUserId)
  );

  const sellingOrders = orders.filter(
    (order) => currentUserId && String(order.seller_id) === String(currentUserId)
  );

  const currentOrders = activeTab === "BUYING" ? buyingOrders : sellingOrders;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-heading text-3xl font-extrabold text-[#0B1C30]">
          Orders
        </h1>
        <p className="font-body text-sm text-[#5D5E61] mt-1">
          Track your purchases and sales
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E2E2E5] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("BUYING")}
          className={`px-4 py-2 font-body text-xs font-semibold rounded-md transition-colors ${
            activeTab === "BUYING"
              ? "bg-[#00453D] text-white shadow-sm"
              : "bg-[#EFF4FF] text-[#3F4946] hover:bg-[#E5EEFF]"
          }`}
        >
          Buying {user && buyingOrders.length > 0 && `(${buyingOrders.length})`}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("SELLING")}
          className={`px-4 py-2 font-body text-xs font-semibold rounded-md transition-colors ${
            activeTab === "SELLING"
              ? "bg-[#00453D] text-white shadow-sm"
              : "bg-[#EFF4FF] text-[#3F4946] hover:bg-[#E5EEFF]"
          }`}
        >
          Selling {user && sellingOrders.length > 0 && `(${sellingOrders.length})`}
        </button>
      </div>

      {/* Unauthenticated State */}
      {!user && !authLoading && (
        <div className="rounded-lg border border-[#BEC9C5] bg-[#E5EEFF] p-8 text-center space-y-3 font-body">
          <p className="text-sm font-semibold text-[#0B1C30]">
            Sign in to view your orders.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center rounded-md bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors"
          >
            Sign In Now
          </Link>
        </div>
      )}

      {/* Loading Skeleton State */}
      {(loading || authLoading) && user && (
        <div className="space-y-4 py-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-5 animate-pulse space-y-4"
            >
              <div className="flex justify-between items-center border-b border-[#E2E2E5] pb-3">
                <div className="h-4 w-32 bg-[#E2E2E5] rounded"></div>
                <div className="h-5 w-20 bg-[#E2E2E5] rounded-md"></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="h-10 bg-[#EFF4FF] rounded"></div>
                <div className="h-10 bg-[#EFF4FF] rounded"></div>
                <div className="h-10 bg-[#EFF4FF] rounded"></div>
                <div className="h-10 bg-[#EFF4FF] rounded"></div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {error && !loading && user && (
        <div className="rounded-lg border border-[#BEC9C5] bg-rose-50 p-8 text-center space-y-3 font-body">
          <div className="flex justify-center text-[#BA1A1A]">
            <AlertCircleIcon width={32} height={32} />
          </div>
          <p className="text-base font-bold text-[#BA1A1A]">
            Unable to load orders
          </p>
          <p className="text-xs text-[#5D5E61]">
            {error}
          </p>
          <button
            type="button"
            onClick={fetchOrdersData}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-sm"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty States */}
      {!loading && !error && user && currentOrders.length === 0 && (
        <div>
          {activeTab === "BUYING" ? (
            <div className="rounded-lg border border-dashed border-[#BEC9C5] bg-[#FFFFFF] p-12 text-center text-[#5D5E61] space-y-3 font-body">
              <p className="text-base font-bold text-[#0B1C30]">
                No purchases yet
              </p>
              <p className="text-xs text-[#6F7976]">
                Orders from auctions you win will appear here.
              </p>
              <div className="pt-2">
                <Link
                  to="/auctions"
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-sm"
                >
                  Browse Auctions <ArrowRightIcon width={14} height={14} />
                </Link>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-[#BEC9C5] bg-[#FFFFFF] p-12 text-center text-[#5D5E61] space-y-3 font-body">
              <p className="text-base font-bold text-[#0B1C30]">
                No sales yet
              </p>
              <p className="text-xs text-[#6F7976]">
                Orders from auctions you sell will appear here.
              </p>
              <div className="pt-2">
                <Link
                  to="/auctions"
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#00453D] px-4 py-2 text-xs font-bold text-white hover:bg-[#005F54] transition-colors shadow-sm"
                >
                  My Auctions <ArrowRightIcon width={14} height={14} />
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Orders List / Cards */}
      {!loading && !error && user && currentOrders.length > 0 && (
        <div className="space-y-4">
          {currentOrders.map((order, idx) => {
            const orderId = order.order_id || order.id;
            const trackingDisplay = order.tracking_number
              ? `${order.carrier || "Carrier"} • ${order.tracking_number}`
              : order.carrier
              ? `${order.carrier} (No tracking)`
              : (order.status || "").toUpperCase() === "SHIPPED" ||
                (order.status || "").toUpperCase() === "DELIVERED" ||
                (order.status || "").toUpperCase() === "COMPLETED"
              ? "In transit"
              : "Not shipped";

            const userRoleLabel = activeTab === "BUYING" ? "Seller" : "Buyer";
            const targetUserDisplay = activeTab === "BUYING"
              ? (order.seller_name || (order.seller_username ? (order.seller_username.startsWith("@") ? order.seller_username : `@${order.seller_username}`) : (order.seller_id ? `Seller (${order.seller_id.slice(0, 8)})` : "Verified Seller")))
              : (order.buyer_name || (order.buyer_username ? (order.buyer_username.startsWith("@") ? order.buyer_username : `@${order.buyer_username}`) : (order.buyer_id ? `Buyer (${order.buyer_id.slice(0, 8)})` : "Verified Buyer")));

            return (
              <div
                key={orderId || order.auction_id || `order-${idx}`}
                className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-4 font-body"
              >
                {/* Header Row: Product/Auction title, Status */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E2E5] pb-3">
                  <div className="space-y-0.5">
                    <div className="font-heading text-sm font-bold text-[#0B1C30]">
                      {order.auction_title || order.item_title || order.title || "Acquisition Order"}
                    </div>
                    <div className="text-xs text-[#6F7976]">
                      Placed on {formatDate(order.created_at)}
                    </div>
                  </div>
                  <StatusBadge status={order.status} />
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-[#3F4946]">
                  {/* Amount */}
                  <div>
                    <span className="text-[#6F7976] font-mono block text-[11px] uppercase tracking-wider">
                      Amount
                    </span>
                    <span className="font-heading text-lg font-extrabold text-[#00453D]">
                      {formatCurrency(order.amount)}
                    </span>
                  </div>

                  {/* Date */}
                  <div>
                    <span className="text-[#6F7976] font-mono block text-[11px] uppercase tracking-wider">
                      {activeTab === "BUYING" ? "Ordered" : "Order Created"}
                    </span>
                    <span className="font-medium text-[#0B1C30]">
                      {formatDate(order.created_at)}
                    </span>
                  </div>

                  {/* Buyer / Seller */}
                  <div>
                    <span className="text-[#6F7976] font-mono block text-[11px] uppercase tracking-wider">
                      {userRoleLabel}
                    </span>
                    <span className="font-semibold text-[#0B1C30] truncate block">
                      {targetUserDisplay}
                    </span>
                  </div>

                  {/* Tracking / Carrier */}
                  <div>
                    <span className="text-[#6F7976] font-mono block text-[11px] uppercase tracking-wider">
                      Tracking
                    </span>
                    <span className="font-medium text-[#0B1C30] truncate block">
                      {trackingDisplay}
                    </span>
                  </div>
                </div>

                {/* Card Action */}
                <div className="flex justify-end pt-2 border-t border-[#F8F9FF]">
                  <Link
                    to={`/orders/${orderId}`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#00453D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005F54] transition-colors shadow-sm"
                  >
                    View Order <ArrowRightIcon width={14} height={14} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
