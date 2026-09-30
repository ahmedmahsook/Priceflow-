import React, { useState } from "react";
import { PackageIcon } from "../ui/icons";

export default function AuctionImageGallery({ imageUrl, title }) {
  const [imgError, setImgError] = useState(false);

  const hasImage = Boolean(imageUrl) && !imgError;

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs space-y-4">
      {/* Main Image Stage */}
      <div className="relative overflow-hidden rounded-lg bg-[#F8FAFC] border border-[#F1F5F9] flex items-center justify-center min-h-[320px] sm:min-h-[400px]">
        {hasImage ? (
          <img
            src={imageUrl}
            alt={title || "Product display"}
            onError={() => setImgError(true)}
            className="max-h-[380px] w-full object-contain p-4 transition-transform duration-300 hover:scale-[1.02]"
          />
        ) : (
          <div className="flex flex-col items-center justify-center p-12 text-center text-[#94A3B8] space-y-2">
            <PackageIcon width={48} height={48} className="text-[#CBD5E1]" />
            <p className="font-heading text-sm font-semibold text-[#64748B]">
              {title || "PriceFlow Auction Listing"}
            </p>
            <span className="font-mono text-xs text-[#94A3B8]">No image provided</span>
          </div>
        )}
      </div>
    </div>
  );
}
