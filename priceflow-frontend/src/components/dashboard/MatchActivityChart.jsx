import React, { useMemo, useState } from "react";
import { toDate } from "../../utils/formatters";

export default function MatchActivityChart({ matches = [], loading = false }) {
  const [hoveredPoint, setHoveredPoint] = useState(null);

  const chartData = useMemo(() => {
    if (!Array.isArray(matches) || matches.length === 0) {
      return [];
    }

    // Group matches by formatted date key (YYYY-MM-DD for sorting)
    const dateCounts = {};

    matches.forEach((m) => {
      const rawDate = m.matched_at || m.MatchedAt || m.timestamp || m.created_at;
      const parsedDate = toDate(rawDate);
      if (!parsedDate) return;

      const year = parsedDate.getFullYear();
      const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
      const day = String(parsedDate.getDate()).padStart(2, "0");
      const dateKey = `${year}-${month}-${day}`;

      const label = parsedDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });

      if (!dateCounts[dateKey]) {
        dateCounts[dateKey] = {
          dateKey,
          label,
          count: 0,
          timestamp: parsedDate.getTime(),
        };
      }
      dateCounts[dateKey].count += 1;
    });

    // Sort chronologically
    return Object.values(dateCounts).sort((a, b) => a.timestamp - b.timestamp);
  }, [matches]);

  if (loading) {
    return (
      <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="space-y-1">
          <div className="h-5 w-32 animate-pulse rounded bg-[#E2E2E5]" />
          <div className="h-3.5 w-48 animate-pulse rounded bg-[#F1F5F9]" />
        </div>
        <div className="flex h-56 items-center justify-center">
          <div className="h-28 w-full max-w-sm animate-pulse rounded bg-[#F1F5F9]" />
        </div>
      </div>
    );
  }

  // Chart dimensions
  const svgWidth = 500;
  const svgHeight = 170;
  const padLeft = 36;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 32;

  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;

  const maxCount = chartData.length > 0 ? Math.max(...chartData.map((d) => d.count), 4) : 4;
  const yTicks = [0, Math.ceil(maxCount / 2), maxCount];

  // Calculate coordinates
  const points = chartData.map((d, index) => {
    const x =
      chartData.length === 1
        ? padLeft + plotWidth / 2
        : padLeft + (index / (chartData.length - 1)) * plotWidth;
    const y = padTop + plotHeight - (d.count / maxCount) * plotHeight;
    return { ...d, x, y };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPoints =
    points.length > 0
      ? `${points[0].x},${padTop + plotHeight} ${polylinePoints} ${
          points[points.length - 1].x
        },${padTop + plotHeight}`
      : "";

  return (
    <div className="rounded-lg border border-[#E2E2E5] bg-[#FFFFFF] p-5 sm:p-6 shadow-sm space-y-5 flex flex-col justify-between">
      {/* Title & Description */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-heading text-base font-bold text-[#0B1C30]">
            Match Activity
          </h2>
          <p className="font-body text-xs text-[#5D5E61] mt-0.5">
            Number of auctions matched over time.
          </p>
        </div>

        {chartData.length > 0 && (
          <span className="rounded-md bg-[#EFF4FF] border border-[#BEC9C5] px-2.5 py-1 font-mono text-[10px] font-bold text-[#00453D] shrink-0">
            {matches.length} Total Matches
          </span>
        )}
      </div>

      {chartData.length === 0 ? (
        <div className="flex h-56 flex-col items-center justify-center rounded-md border border-dashed border-[#BEC9C5] bg-[#F8F9FF] p-6 text-center text-[#5D5E61]">
          <p className="font-body text-xs font-semibold text-[#0B1C30]">
            No matches recorded yet.
          </p>
          <span className="font-body text-[11px] text-[#6F7976] mt-0.5">
            Cleared trades will plot here automatically by settlement date.
          </span>
        </div>
      ) : (
        <div className="relative w-full pt-1">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-auto overflow-visible"
          >
            {/* Horizontal Gridlines & Y-Axis Labels */}
            {yTicks.map((tickVal) => {
              const yPos = padTop + plotHeight - (tickVal / maxCount) * plotHeight;
              return (
                <g key={tickVal}>
                  <line
                    x1={padLeft}
                    y1={yPos}
                    x2={svgWidth - padRight}
                    y2={yPos}
                    stroke="#E2E2E5"
                    strokeDasharray={tickVal === 0 ? "none" : "3,3"}
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={yPos + 3.5}
                    textAnchor="end"
                    className="font-mono text-[10px] fill-[#6F7976]"
                  >
                    {tickVal}
                  </text>
                </g>
              );
            })}

            {/* Gradient / Subtle Fill Area Under Line */}
            {areaPoints && (
              <polygon
                points={areaPoints}
                fill="#00453D"
                fillOpacity="0.08"
              />
            )}

            {/* Polyline Path */}
            {polylinePoints && (
              <polyline
                points={polylinePoints}
                fill="none"
                stroke="#00453D"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Data Points */}
            {points.map((pt, idx) => (
              <g key={idx}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredPoint?.index === idx ? 5.5 : 4}
                  fill="#FFFFFF"
                  stroke="#00453D"
                  strokeWidth="2.5"
                  className="cursor-pointer transition-all duration-150"
                  onMouseEnter={() => setHoveredPoint({ ...pt, index: idx })}
                  onMouseLeave={() => setHoveredPoint(null)}
                />

                {/* X-axis Date Label */}
                <text
                  x={pt.x}
                  y={svgHeight - 10}
                  textAnchor="middle"
                  className="font-mono text-[10px] fill-[#6F7976]"
                >
                  {pt.label}
                </text>
              </g>
            ))}
          </svg>

          {/* Hover Tooltip */}
          {hoveredPoint && (
            <div
              className="pointer-events-none absolute -top-3 rounded bg-[#0B1C30] px-2 py-1 font-mono text-[10px] font-bold text-white shadow-md -translate-x-1/2 -translate-y-full"
              style={{
                left: `${(hoveredPoint.x / svgWidth) * 100}%`,
              }}
            >
              {hoveredPoint.label}: {hoveredPoint.count} match{hoveredPoint.count > 1 ? "es" : ""}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
