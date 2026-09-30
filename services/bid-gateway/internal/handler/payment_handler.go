package handler

import (
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/gofiber/fiber/v2"
)

type PaymentHandler struct {
	paymentClient *client.PaymentClient
}

func NewPaymentHandler(paymentClient *client.PaymentClient) *PaymentHandler {
	return &PaymentHandler{
		paymentClient: paymentClient,
	}
}

type createPaymentRequest struct {
	Amount   int64  `json:"amount"`
	Currency string `json:"currency"`
}

func (h *PaymentHandler) CreatePayment(c *fiber.Ctx) error {
	userID, ok := c.Locals("user_id").(string)
	if !ok || userID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "user authentication required",
		})
	}

	var req createPaymentRequest

	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	if req.Amount <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "amount must be positive",
		})
	}

	if req.Currency == "" {
		req.Currency = "INR"
	}

	resp, err := h.paymentClient.CreatePayment(
		c.Context(),
		&pb.CreatePaymentRequest{
			UserId:   userID,
			Amount:   req.Amount,
			Currency: req.Currency,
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

	return c.Status(fiber.StatusCreated).JSON(resp.GetPayment())
}

func (h *PaymentHandler) GetPayment(c *fiber.Ctx) error {
	userID, ok := c.Locals("user_id").(string)
	if !ok || userID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "user authentication required",
		})
	}

	paymentID := c.Params("id")

	if paymentID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "payment id is required",
		})
	}

	resp, err := h.paymentClient.GetPayment(
		c.Context(),
		&pb.GetPaymentRequest{
			PaymentId: paymentID,
			UserId:    userID,
		},
	)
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

	return c.JSON(resp.GetPayment())
}

type verifyPaymentRequest struct {
	RazorpayPaymentID string `json:"razorpay_payment_id"`
	RazorpayOrderID   string `json:"razorpay_order_id"`
	RazorpaySignature string `json:"razorpay_signature"`
}

func (h *PaymentHandler) VerifyPayment(c *fiber.Ctx) error {
	userID, ok := c.Locals("user_id").(string)
	if !ok || userID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "user authentication required",
		})
	}

	paymentID := c.Params("id")

	if paymentID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "payment id is required",
		})
	}

	var req verifyPaymentRequest

	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	if req.RazorpayPaymentID == "" ||
		req.RazorpayOrderID == "" ||
		req.RazorpaySignature == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "razorpay payment details are required",
		})
	}

	resp, err := h.paymentClient.VerifyPayment(
		c.Context(),
		&pb.VerifyPaymentRequest{
			PaymentId:         paymentID,
			UserId:            userID,
			RazorpayPaymentId: req.RazorpayPaymentID,
			RazorpayOrderId:   req.RazorpayOrderID,
			RazorpaySignature: req.RazorpaySignature,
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

	return c.JSON(resp.GetPayment())
}