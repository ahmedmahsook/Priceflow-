package handler

import (
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"

	"github.com/ahmedmahsook/priceflow/pkg/money"
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	priceflowws "github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/websocket"
)

type OrderHandler struct {
	orderClient  *client.OrderClient
	escrowClient *client.EscrowClient
	authClient   *client.AuthClient
	wsManager    *priceflowws.Manager
}

func NewOrderHandler(
	orderClient *client.OrderClient,
	escrowClient *client.EscrowClient,
	authClient *client.AuthClient,
	wsManager *priceflowws.Manager,
) *OrderHandler {
	return &OrderHandler{
		orderClient:  orderClient,
		escrowClient: escrowClient,
		authClient:   authClient,
		wsManager:    wsManager,
	}
}

func orderToAPI(order *pb.Order) fiber.Map {
	if order == nil {
		return nil
	}

	amount := money.Amount(order.Amount).Display()

	return fiber.Map{
		"order_id":         order.OrderId,
		"auction_id":       order.AuctionId,
		"match_id":         order.MatchId,
		"buyer_id":         order.BuyerId,
		"seller_id":        order.SellerId,
		"amount":           amount.Amount,
		"currency":         amount.Currency,
		"status":           order.Status,
		"shipping_address": order.ShippingAddress,
		"carrier":          order.Carrier,
		"tracking_number":  order.TrackingNumber,
		"shipped_at":       order.ShippedAt,
		"delivered_at":     order.DeliveredAt,
		"created_at":       order.CreatedAt,
		"updated_at":       order.UpdatedAt,
	}
}

func ordersToAPI(orders []*pb.Order) []fiber.Map {
	result := make([]fiber.Map, 0, len(orders))

	for _, order := range orders {
		result = append(result, orderToAPI(order))
	}

	return result
}

func (h *OrderHandler) orderToAPI(c *fiber.Ctx, order *pb.Order) fiber.Map {
	if order == nil {
		return nil
	}

	amount := money.Amount(order.Amount).Display()

	res := fiber.Map{
		"order_id":         order.OrderId,
		"auction_id":       order.AuctionId,
		"match_id":         order.MatchId,
		"buyer_id":         order.BuyerId,
		"seller_id":        order.SellerId,
		"amount":           amount.Amount,
		"currency":         amount.Currency,
		"status":           order.Status,
		"shipping_address": order.ShippingAddress,
		"carrier":          order.Carrier,
		"tracking_number":  order.TrackingNumber,
		"shipped_at":       order.ShippedAt,
		"delivered_at":     order.DeliveredAt,
		"created_at":       order.CreatedAt,
		"updated_at":       order.UpdatedAt,
	}

	if h.authClient != nil && c != nil {
		usersResp, err := h.authClient.ListUsers(c.Context(), &pb.ListUsersRequest{})
		if err == nil && usersResp != nil {
			for _, u := range usersResp.Users {
				if u.Id == order.BuyerId {
					res["buyer_name"] = u.Name
					res["buyer_username"] = u.Username
					res["buyer_email"] = u.Email
				}
				if u.Id == order.SellerId {
					res["seller_name"] = u.Name
					res["seller_username"] = u.Username
					res["seller_email"] = u.Email
				}
			}
		}
	}

	return res
}

func (h *OrderHandler) ordersToAPI(c *fiber.Ctx, orders []*pb.Order) []fiber.Map {
	result := make([]fiber.Map, 0, len(orders))
	if len(orders) == 0 {
		return result
	}

	var userMap map[string]*pb.AdminUser
	if h.authClient != nil && c != nil {
		usersResp, err := h.authClient.ListUsers(c.Context(), &pb.ListUsersRequest{})
		if err == nil && usersResp != nil {
			userMap = make(map[string]*pb.AdminUser, len(usersResp.Users))
			for _, u := range usersResp.Users {
				userMap[u.Id] = u
			}
		}
	}

	for _, order := range orders {
		if order == nil {
			continue
		}
		amount := money.Amount(order.Amount).Display()
		m := fiber.Map{
			"order_id":         order.OrderId,
			"auction_id":       order.AuctionId,
			"match_id":         order.MatchId,
			"buyer_id":         order.BuyerId,
			"seller_id":        order.SellerId,
			"amount":           amount.Amount,
			"currency":         amount.Currency,
			"status":           order.Status,
			"shipping_address": order.ShippingAddress,
			"carrier":          order.Carrier,
			"tracking_number":  order.TrackingNumber,
			"shipped_at":       order.ShippedAt,
			"delivered_at":     order.DeliveredAt,
			"created_at":       order.CreatedAt,
			"updated_at":       order.UpdatedAt,
		}
		if userMap != nil {
			if buyer, ok := userMap[order.BuyerId]; ok {
				m["buyer_name"] = buyer.Name
				m["buyer_username"] = buyer.Username
				m["buyer_email"] = buyer.Email
			}
			if seller, ok := userMap[order.SellerId]; ok {
				m["seller_name"] = seller.Name
				m["seller_username"] = seller.Username
				m["seller_email"] = seller.Email
			}
		}
		result = append(result, m)
	}

	return result
}

func escrowToAPI(escrow *pb.Escrow) fiber.Map {
	if escrow == nil {
		return nil
	}

	amount := money.Amount(escrow.Amount).Display()

	return fiber.Map{
		"escrow_id":             escrow.EscrowId,
		"auction_id":            escrow.AuctionId,
		"match_id":              escrow.MatchId,
		"bid_id":                escrow.BidId,
		"buyer_id":              escrow.BuyerId,
		"seller_id":             escrow.SellerId,
		"amount":                amount.Amount,
		"currency":              amount.Currency,
		"status":                escrow.Status,
		"created_at":             escrow.CreatedAt,
		"updated_at":             escrow.UpdatedAt,
		"protection_started_at": escrow.ProtectionStartedAt,
	}
}

func (h *OrderHandler) GetOrder(c *fiber.Ctx) error {
	orderID := c.Params("id")

	if err := uuid.Validate(orderID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid order id",
		})
	}

	userID, ok := c.Locals("user_id").(string)
	if !ok || userID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "unauthorized",
		})
	}

	resp, err := h.orderClient.GetOrder(c.Context(), &pb.GetOrderRequest{
		OrderId: orderID,
		UserId:  userID,
	})
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(h.orderToAPI(c, resp.GetOrder()))
}

func (h *OrderHandler) GetOrderByAuctionID(c *fiber.Ctx) error {
	auctionID := c.Params("id")

	if err := uuid.Validate(auctionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	userID, ok := c.Locals("user_id").(string)
	if !ok || userID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "unauthorized",
		})
	}

	resp, err := h.orderClient.GetOrderByAuctionID(c.Context(), &pb.GetOrderByAuctionIDRequest{
		AuctionId: auctionID,
		UserId:    userID,
	})
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(h.orderToAPI(c, resp.GetOrder()))
}
func (h *OrderHandler) ConfirmOrder(c *fiber.Ctx) error {
	orderID := c.Params("id")

	if err := uuid.Validate(orderID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid order id",
		})
	}

	buyerID, ok := c.Locals("user_id").(string)
	if !ok || buyerID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "unauthorized",
		})
	}

	var body struct {
		ShippingAddress string `json:"shipping_address"`
	}

	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	if body.ShippingAddress == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "shipping address is required",
		})
	}

	resp, err := h.orderClient.ConfirmOrder(c.Context(), &pb.ConfirmOrderRequest{
		OrderId:         orderID,
		BuyerId:         buyerID,
		ShippingAddress: body.ShippingAddress,
	})
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	if h.wsManager != nil && resp.GetOrder() != nil {
		h.wsManager.SendToUser(resp.GetOrder().SellerId, map[string]any{
			"type":           "ORDER_STATUS",
			"title":          "Order confirmed",
			"message":        "Buyer has confirmed order and provided shipping address.",
			"reference_type": "ORDER",
			"reference_id":   orderID,
			"user_id":        resp.GetOrder().SellerId,
		})
	}

	return c.JSON(h.orderToAPI(c, resp.GetOrder()))
}

func (h *OrderHandler) MarkShipped(c *fiber.Ctx) error {
	orderID := c.Params("id")

	if err := uuid.Validate(orderID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid order id",
		})
	}

	sellerID, ok := c.Locals("user_id").(string)
	if !ok || sellerID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "unauthorized",
		})
	}

	var body struct {
		Carrier        string `json:"carrier"`
		TrackingNumber string `json:"tracking_number"`
	}

	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	if body.Carrier == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "carrier is required",
		})
	}

	if body.TrackingNumber == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "tracking number is required",
		})
	}

	resp, err := h.orderClient.MarkShipped(c.Context(), &pb.OrderMarkShippedRequest{
		OrderId:        orderID,
		SellerId:       sellerID,
		Carrier:        body.Carrier,
		TrackingNumber: body.TrackingNumber,
	})
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	if h.wsManager != nil && resp.GetOrder() != nil {
		h.wsManager.SendToUser(resp.GetOrder().BuyerId, map[string]any{
			"type":           "ORDER_STATUS",
			"title":          "Order shipped",
			"message":        "Your order has been shipped.",
			"reference_type": "ORDER",
			"reference_id":   orderID,
			"user_id":        resp.GetOrder().BuyerId,
		})
	}

	return c.JSON(h.orderToAPI(c, resp.GetOrder()))
}

func (h *OrderHandler) MarkDelivered(c *fiber.Ctx) error {
	orderID := c.Params("id")

	if err := uuid.Validate(orderID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid order id",
		})
	}

	buyerID, ok := c.Locals("user_id").(string)
	if !ok || buyerID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "unauthorized",
		})
	}

	resp, err := h.orderClient.MarkDelivered(c.Context(), &pb.OrderMarkDeliveredRequest{
		OrderId: orderID,
		BuyerId: buyerID,
	})
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	if h.wsManager != nil && resp.GetOrder() != nil {
		h.wsManager.SendToUser(resp.GetOrder().BuyerId, map[string]any{
			"type":           "ORDER_STATUS",
			"title":          "Order delivered",
			"message":        "Your order has been marked as delivered.",
			"reference_type": "ORDER",
			"reference_id":   orderID,
			"user_id":        resp.GetOrder().BuyerId,
		})
	}

	return c.JSON(h.orderToAPI(c, resp.GetOrder()))
}

func (h *OrderHandler) ConfirmReceipt(c *fiber.Ctx) error {
	orderID := c.Params("id")

	if err := uuid.Validate(orderID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid order id",
		})
	}

	buyerID, ok := c.Locals("user_id").(string)
	if !ok || buyerID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "unauthorized",
		})
	}

	resp, err := h.orderClient.ConfirmReceipt(c.Context(), &pb.ConfirmReceiptRequest{
		OrderId: orderID,
		BuyerId: buyerID,
	})
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	if h.wsManager != nil && resp.GetOrder() != nil {
		h.wsManager.SendToUser(resp.GetOrder().SellerId, map[string]any{
			"type":           "ORDER_STATUS",
			"title":          "Order completed",
			"message":        "Buyer has confirmed receipt of order.",
			"reference_type": "ORDER",
			"reference_id":   orderID,
			"user_id":        resp.GetOrder().SellerId,
		})
	}

	return c.JSON(h.orderToAPI(c, resp.GetOrder()))
}

func (h *OrderHandler) GetEscrowByAuctionID(c *fiber.Ctx) error {
	auctionID := c.Params("id")

	if err := uuid.Validate(auctionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	resp, err := h.escrowClient.GetEscrowByAuctionID(c.Context(), &pb.GetEscrowByAuctionIDRequest{
		AuctionId: auctionID,
	})
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(escrowToAPI(resp.GetEscrow()))
}

func (h *OrderHandler) ListMyOrders(c *fiber.Ctx) error {
	userID, ok := c.Locals("user_id").(string)
	if !ok || userID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "unauthorized",
		})
	}

	resp, err := h.orderClient.ListMyOrders(
		c.Context(),
		&pb.ListMyOrdersRequest{
			UserId: userID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(h.ordersToAPI(c, resp.GetOrders()))
}
