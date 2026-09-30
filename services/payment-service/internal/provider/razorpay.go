package provider

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"

	razorpay "github.com/razorpay/razorpay-go"
)

type RazorpayProvider struct {
	client    *razorpay.Client
	keySecret string
}

func NewRazorpayProvider(keyID string, keySecret string) *RazorpayProvider {
	return &RazorpayProvider{
		client:    razorpay.NewClient(keyID, keySecret),
		keySecret: keySecret,
	}
}

type CreateOrderRequest struct {
	Amount   int64
	Currency string
	Receipt  string
}

type CreateOrderResponse struct {
	OrderID  string
	Amount   int64
	Currency string
}

func (p *RazorpayProvider) CreateOrder(req CreateOrderRequest) (*CreateOrderResponse, error) {
	if req.Amount <= 0 {
		return nil, fmt.Errorf("order amount must be positive")
	}

	if req.Currency == "" {
		req.Currency = "INR"
	}

	if req.Receipt == "" {
		return nil, fmt.Errorf("receipt is required")
	}

	data := map[string]interface{}{
		"amount":   req.Amount,
		"currency": req.Currency,
		"receipt":  req.Receipt,
	}

	order, err := p.client.Order.Create(data, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create razorpay order: %w", err)
	}

	orderID, ok := order["id"].(string)
	if !ok || orderID == "" {
		return nil, fmt.Errorf("razorpay response missing order id")
	}

	return &CreateOrderResponse{
		OrderID:  orderID,
		Amount:   req.Amount,
		Currency: req.Currency,
	}, nil
}

func (p *RazorpayProvider) VerifyPaymentSignature(orderID string, paymentID string, signature string) error {
	if orderID == "" {
		return fmt.Errorf("razorpay order id is required")
	}

	if paymentID == "" {
		return fmt.Errorf("razorpay payment id is required")
	}

	if signature == "" {
		return fmt.Errorf("razorpay signature is required")
	}

	if p.keySecret == "" {
		return fmt.Errorf("razorpay key secret is not configured")
	}

	payload := orderID + "|" + paymentID

	mac := hmac.New(sha256.New, []byte(p.keySecret))
	_, _ = mac.Write([]byte(payload))

	expectedSignature := hex.EncodeToString(mac.Sum(nil))

	if !hmac.Equal(
		[]byte(expectedSignature),
		[]byte(signature),
	) {
		return fmt.Errorf("invalid razorpay payment signature")
	}

	return nil
}