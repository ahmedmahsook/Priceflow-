import { useState, useEffect } from "react";
import { toDate } from "../utils/formatters";

export default function useCountdown(targetIso) {
  const targetMs = toDate(targetIso)?.getTime() ?? null;

  const [timeLeft, setTimeLeft] = useState(() => calculateTimeLeft(targetMs));

  useEffect(() => {
    if (!targetMs) {
      setTimeLeft(calculateTimeLeft(null));
      return;
    }

    // Immediate update
    setTimeLeft(calculateTimeLeft(targetMs));

    const interval = setInterval(() => {
      const updated = calculateTimeLeft(targetMs);
      setTimeLeft(updated);
      if (updated.isPast) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [targetMs]);

  return timeLeft;
}

function calculateTimeLeft(targetMs) {
  if (!targetMs || isNaN(targetMs)) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      ms: 0,
      isPast: true,
      label: "—",
    };
  }

  const now = Date.now();
  const diff = targetMs - now;

  if (diff <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      ms: 0,
      isPast: true,
      label: "Ended",
    };
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / 1000 / 60) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  const pad = (n) => String(n).padStart(2, "0");

  let label = "";
  let digitalLabel = "";
  if (days > 0) {
    label = `${days}d ${pad(hours)}h ${pad(minutes)}m`;
    digitalLabel = `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  } else if (hours > 0) {
    label = `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
    digitalLabel = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  } else {
    label = `${pad(minutes)}m ${pad(seconds)}s`;
    digitalLabel = `00:${pad(minutes)}:${pad(seconds)}`;
  }

  return {
    days,
    hours,
    minutes,
    seconds,
    ms: diff,
    isPast: false,
    label,
    digitalLabel,
  };
}
