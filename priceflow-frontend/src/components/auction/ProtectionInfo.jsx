import React from "react";
import { ShieldCheckIcon, ClockIcon, CheckCircleIcon } from "../ui/icons";

export default function ProtectionInfo() {
  const features = [
    {
      icon: ShieldCheckIcon,
      title: "Secure Wallet Hold",
      description:
        "When you place a bid, the amount is held safely in your wallet. If outbid, your hold is released immediately.",
    },
    {
      icon: ClockIcon,
      title: "Escrow Protection",
      description:
        "Winning payments are protected in escrow and disbursed to the seller only after successful item delivery.",
    },
    {
      icon: CheckCircleIcon,
      title: "Verified Delivery",
      description:
        "Track shipments transparently with built-in receipt confirmation and buyer protection.",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
      {features.map((feat, idx) => {
        const Icon = feat.icon;
        return (
          <div
            key={idx}
            className="flex items-start gap-3.5 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E6F7F2] text-[#005F54]">
              <Icon width={20} height={20} className="text-[#005F54]" />
            </div>
            <div className="space-y-1">
              <h3 className="font-heading text-[13px] sm:text-sm font-bold text-[#0B1C30]">
                {feat.title}
              </h3>
              <p className="font-body text-xs leading-relaxed text-[#64748B]">
                {feat.description}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
