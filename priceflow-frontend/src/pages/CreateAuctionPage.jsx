import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { createAuction } from "../api/auctions";
import { uploadAuctionImage } from "../api/cloudinary";
import { AlertCircleIcon } from "../components/ui/icons";

export default function CreateAuctionPage() {
  const navigate = useNavigate();

  const now = new Date();

  const defaultStart = new Date(
    now.getTime() + 5 * 60 * 1000
  )
    .toISOString()
    .slice(0, 16);

  const defaultClose = new Date(
    now.getTime() + 24 * 60 * 60 * 1000
  )
    .toISOString()
    .slice(0, 16);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [startingPrice, setStartingPrice] = useState("");
  const [startAt, setStartAt] = useState(defaultStart);
  const [closesAt, setClosesAt] = useState(defaultClose);

  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [error, setError] = useState(null);

  function handleImageChange(e) {
    const file = e.target.files?.[0];

    if (!file) {
      return;
    }

    setError(null);

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      return;
    }

    const maxSize = 5 * 1024 * 1024;

    if (file.size > maxSize) {
      setError("Image size must be less than 5 MB.");
      return;
    }

    setImageFile(file);

    const previewUrl = URL.createObjectURL(file);
    setImagePreview(previewUrl);

    setImageUrl("");
  }

  function handleRemoveImage() {
    setImageFile(null);
    setImagePreview("");
    setImageUrl("");

    const input = document.getElementById("auction-image");

    if (input) {
      input.value = "";
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    const startDate = new Date(startAt);
    const closeDate = new Date(closesAt);
    const price = Number(startingPrice);

    if (!title.trim()) {
      setError("Please provide an auction title.");
      return;
    }

    if (price <= 0 || !Number.isInteger(price)) {
      setError("Starting price must be a positive amount.");
      return;
    }

    if (isNaN(startDate.getTime()) || isNaN(closeDate.getTime())) {
      setError("Please provide valid start and closing dates.");
      return;
    }

    if (closeDate <= startDate) {
      setError("Closing date must be strictly after the start date.");
      return;
    }

    setSubmitting(true);

    try {
      let uploadedImageUrl = imageUrl;

      if (imageFile) {
        setUploadingImage(true);

        uploadedImageUrl = await uploadAuctionImage(imageFile);

        setImageUrl(uploadedImageUrl);

        setUploadingImage(false);
      }

      const res = await createAuction({
        title: title.trim(),
        description: description.trim(),
        image_url: uploadedImageUrl.trim(),
        starting_price: price,
        start_at: startDate.toISOString(),
        closes_at: closeDate.toISOString(),
      });

      const createdId = res.data?.id;

      if (createdId) {
        navigate(`/auctions/${createdId}`);
      } else {
        navigate("/auctions");
      }
    } catch (err) {
      setUploadingImage(false);

      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Failed to create auction. Ensure you are signed in.";

      setError(msg);
    } finally {
      setSubmitting(false);
      setUploadingImage(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-8 shadow-sm space-y-6">
        {/* Header */}
        <div className="border-b border-[#E2E2E5] pb-4 space-y-1">
          <div className="flex items-center justify-between">
            <h1 className="font-heading text-2xl font-extrabold text-[#0B1C30]">
              Create New Auction
            </h1>

            <span className="font-mono text-xs font-semibold text-[#005F54] bg-[#EFF4FF] px-2.5 py-1 rounded-md border border-[#E2E2E5]">
              Gateway Endpoint
            </span>
          </div>

          <p className="font-body text-xs text-[#5D5E61]">
            Publish new auction parameters to the PriceFlow matching engine.
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-start gap-2 rounded-md bg-rose-50 border border-[#BEC9C5] p-3 font-body text-xs text-[#BA1A1A]">
            <AlertCircleIcon
              className="mt-0.5 shrink-0 text-[#BA1A1A]"
              width={16}
              height={16}
            />

            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6 font-body">
          <div className="space-y-4">
            {/* Title */}
            <div>
              <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
                Auction Title
              </label>

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. iPhone 15 Pro"
                required
                disabled={submitting}
                className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2.5 font-body text-xs font-medium text-[#0B1C30] focus:border-[#005F54] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
                Description
              </label>

              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the item you are auctioning..."
                rows={4}
                disabled={submitting}
                className="w-full resize-none rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2.5 font-body text-xs font-medium text-[#0B1C30] focus:border-[#005F54] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Auction Image */}
            <div>
              <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
                Auction Image
              </label>

              <div className="rounded-md border border-dashed border-[#BEC9C5] bg-[#F8F9FF] p-4">
                {imagePreview ? (
                  <div className="space-y-3">
                    <div className="overflow-hidden rounded-md border border-[#E2E2E5] bg-white">
                      <img
                        src={imagePreview}
                        alt={title || "Auction preview"}
                        className="h-56 w-full object-cover"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-body text-xs font-semibold text-[#0B1C30] truncate">
                          {imageFile?.name}
                        </p>

                        <p className="font-mono text-[10px] text-[#6F7976]">
                          {imageFile
                            ? `${(
                                imageFile.size /
                                1024 /
                                1024
                              ).toFixed(2)} MB`
                            : ""}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        disabled={submitting}
                        className="shrink-0 rounded-md border border-[#BEC9C5] px-3 py-1.5 font-body text-xs font-semibold text-[#BA1A1A] hover:bg-rose-50 disabled:opacity-50"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <label
                    htmlFor="auction-image"
                    className="flex cursor-pointer flex-col items-center justify-center rounded-md px-4 py-8 text-center hover:bg-white transition-colors"
                  >
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#EFF4FF] text-[#005F54]">
                      ↑
                    </div>

                    <span className="font-body text-xs font-bold text-[#0B1C30]">
                      Choose Auction Image
                    </span>

                    <span className="mt-1 font-body text-[11px] text-[#6F7976]">
                      PNG, JPG, JPEG or WEBP · Maximum 5 MB
                    </span>

                    <input
                      id="auction-image"
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/webp"
                      onChange={handleImageChange}
                      disabled={submitting}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <p className="text-[11px] text-[#6F7976] mt-1">
                The selected image will be uploaded to Cloudinary when you
                publish the auction.
              </p>
            </div>

            {/* Starting Price */}
            <div>
              <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
                Starting Price (₹)
              </label>

              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-body text-xs font-semibold text-[#5D5E61]">
                  ₹
                </span>

                <input
                  type="number"
                  min="1"
                  step="1"
                  value={startingPrice}
                  onChange={(e) => setStartingPrice(e.target.value)}
                  placeholder="1000"
                  required
                  disabled={submitting}
                  className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] pl-8 pr-3.5 py-2.5 font-mono text-xs font-medium text-[#0B1C30] focus:border-[#005F54] focus:bg-white focus:outline-none"
                />
              </div>

              <p className="text-[11px] text-[#6F7976] mt-1">
                The first bid must meet or exceed this amount.
              </p>
            </div>

            {/* Start Time */}
            <div>
              <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
                Auction Start Date & Time
              </label>

              <input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                required
                disabled={submitting}
                className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2.5 font-mono text-xs font-medium text-[#0B1C30] focus:border-[#005F54] focus:bg-white focus:outline-none"
              />

              <p className="text-[11px] text-[#6F7976] mt-1">
                When bidding opens. If start date is in the future, status will
                be set to SCHEDULED.
              </p>
            </div>

            {/* Close Time */}
            <div>
              <label className="block text-xs font-semibold text-[#0B1C30] mb-1">
                Auction Closing Date & Time
              </label>

              <input
                type="datetime-local"
                value={closesAt}
                onChange={(e) => setClosesAt(e.target.value)}
                required
                disabled={submitting}
                className="w-full rounded-md border border-[#BEC9C5] bg-[#F8F9FF] px-3.5 py-2.5 font-mono text-xs font-medium text-[#0B1C30] focus:border-[#005F54] focus:bg-white focus:outline-none"
              />

              <p className="text-[11px] text-[#6F7976] mt-1">
                When bidding closes and the matching engine executes the
                settlement flow.
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E2E5]">
            <Link
              to="/auctions"
              className="rounded-md border border-[#BEC9C5] px-4 py-2.5 font-body text-xs font-semibold text-[#3F4946] hover:bg-[#F8F9FF]"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#00453D] px-6 py-2.5 font-body text-xs font-bold text-white shadow-sm hover:bg-[#005F54] transition-all disabled:opacity-50"
            >
              {uploadingImage
                ? "Uploading Image…"
                : submitting
                ? "Publishing…"
                : "Publish Auction"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}