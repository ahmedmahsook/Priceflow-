package handler

import (
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
)

type OrderHandler struct {
	orderClient *client.OrderClient
}

func NewOrderHandler(orderClient *client.OrderClient) *OrderHandler {
	return &OrderHandler{
		orderClient: orderClient,
	}
}

func (h *OrderHandler) GetOrder(c *fiber.Ctx) error {
	orderID := c.Params("id")

	if err := uuid.Validate(orderID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid order id",
		})
	}

	resp, err := h.orderClient.GetOrder(c.Context(), &pb.GetOrderRequest{
		OrderId: orderID,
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

	return c.JSON(resp.GetOrder())
}

func (h *OrderHandler) GetOrderByAuctionID(c *fiber.Ctx) error {
	auctionID := c.Params("id")

	if err := uuid.Validate(auctionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	resp, err := h.orderClient.GetOrderByAuctionID(c.Context(), &pb.GetOrderByAuctionIDRequest{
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

	return c.JSON(resp.GetOrder())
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

	return c.JSON(resp.GetOrder())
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

	return c.JSON(resp.GetOrder())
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

	return c.JSON(resp.GetOrder())
}