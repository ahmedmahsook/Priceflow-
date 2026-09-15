package handler

import (
	"github.com/gofiber/contrib/websocket"
	"github.com/gofiber/fiber/v2"

	priceflowws "github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/websocket"
)

type WSHandler struct {
	manager *priceflowws.Manager
}

func NewWSHandler(manager *priceflowws.Manager) *WSHandler {
	return &WSHandler{
		manager: manager,
	}
}

// UpgradeCheck must run AFTER middleware.JWT(secret)
// and confirms this is actually a WebSocket upgrade request.
func UpgradeCheck(c *fiber.Ctx) error {
	if !websocket.IsWebSocketUpgrade(c) {
		return fiber.ErrUpgradeRequired
	}

	return c.Next()
}

func (h *WSHandler) HandleConnection() fiber.Handler {
	return websocket.New(func(c *websocket.Conn) {
		userID, ok := c.Locals("user_id").(string)
		if !ok || userID == "" {
			_ = c.Close()
			return
		}

		auctionID := c.Params("id")

		h.manager.Subscribe(auctionID, userID, c)

		defer h.manager.Unsubscribe(auctionID, userID, c)

		for {
			if _, _, err := c.ReadMessage(); err != nil {
				break
			}
		}
	})
}
