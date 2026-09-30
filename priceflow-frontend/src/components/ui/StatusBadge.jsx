import React from "react";

export default function StatusBadge({ status }) {
  const normalized = String(status || "").toUpperCase();

  let badgeStyle = "bg-[#F8F9FF] text-[#6F7976] border-[#E2E2E5]";
  let label = normalized || "UNKNOWN";
  let showDot = false;

  switch (normalized) {
    case "OPEN":
    case "LIVE":
      badgeStyle = "bg-[#EFF4FF] text-[#00453D] border-[#BEC9C5] font-semibold";
      label = "LIVE";
      showDot = true;
      break;
    case "SCHEDULED":
    case "UPCOMING":
      badgeStyle = "bg-[#E5EEFF] text-[#0B1C30] border-[#BEC9C5] font-medium";
      label = "UPCOMING";
      break;
    case "CLOSED":
    case "ENDED":
      badgeStyle = "bg-[#F8F9FF] text-[#6F7976] border-[#E2E2E5]";
      label = "CLOSED";
      break;
    case "MATCHED":
      badgeStyle = "bg-[#DCE9FF] text-[#00453D] border-[#BEC9C5] font-semibold";
      label = "MATCHED";
      break;
    case "CONFIRMED":
      badgeStyle = "bg-[#EFF4FF] text-[#00453D] border-[#BEC9C5] font-semibold";
      label = "CONFIRMED";
      break;
    case "SHIPPED":
      badgeStyle = "bg-[#DCE9FF] text-[#00453D] border-[#00453D] font-semibold";
      label = "SHIPPED";
      break;
    case "DELIVERED":
      badgeStyle = "bg-[#E5EEFF] text-[#0B1C30] border-[#BEC9C5] font-semibold";
      label = "DELIVERED";
      break;
    case "COMPLETED":
      badgeStyle = "bg-[#00453D] text-white border-[#00453D] font-semibold";
      label = "COMPLETED";
      break;
    case "CANCELLED":
    case "CANCELED":
      badgeStyle = "bg-rose-50 text-[#BA1A1A] border-[#BEC9C5]";
      label = "CANCELLED";
      break;
    case "REFUNDED":
      badgeStyle = "bg-rose-50 text-[#BA1A1A] border-[#BEC9C5] font-semibold";
      label = "REFUNDED";
      break;
    case "ENDING-SOON":
    case "ENDING_SOON":
      badgeStyle = "bg-[#EFF4FF] text-[#BA1A1A] border-[#BA1A1A] font-semibold animate-pulse";
      label = "ENDING SOON";
      showDot = true;
      break;
    case "WINNING":
      badgeStyle = "bg-[#00453D] text-white border-[#00453D] font-semibold";
      label = "WINNING";
      break;
    case "OUTBID":
      badgeStyle = "bg-rose-50 text-[#BA1A1A] border-[#BEC9C5] font-semibold";
      label = "OUTBID";
      break;
    default:
      break;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 font-body text-xs tracking-wide rounded-md border ${badgeStyle}`}
    >
      {showDot && (
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#8CD6C8] opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-[#005F54]"></span>
        </span>
      )}
      {label}
    </span>
  );
}
