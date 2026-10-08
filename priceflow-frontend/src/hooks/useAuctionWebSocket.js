import { useEffect } from "react";

export default function useAuctionWebSocket(auctionId, onMessage) {
  useEffect(() => {
    if (!auctionId) {
      return;
    }

    const wsBaseUrl =
      import.meta.env.VITE_WS_BASE_URL || "ws://localhost:8081";

    const ws = new WebSocket(
      `${wsBaseUrl}/ws/auctions/${auctionId}`
    );

    ws.onopen = () => {
      console.log("WebSocket connected:", auctionId);
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        onMessage(message);
      } catch (error) {
        console.error("Failed to parse WebSocket message:", error);
      }
    };

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
    };

    ws.onclose = () => {
      console.log("WebSocket disconnected:", auctionId);
    };

    return () => {
      ws.close();
    };
  }, [auctionId, onMessage]);
}