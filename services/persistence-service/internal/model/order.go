package model

import "time"

type OrderStatus string


const (
	OrderStatusConfirmed OrderStatus = "CONFIRMED"
	OrderStatusShipped   OrderStatus = "SHIPPED"
	OrderStatusDelivered OrderStatus = "DELIVERED"
	OrderStatusCompleted OrderStatus = "COMPLETED"
	OrderStatusCancelled OrderStatus = "CANCELLED"
	OrderStatusRefunded  OrderStatus = "REFUNDED"
)

type Order struct {
	OrderID         string
	AuctionID       string
	MatchID         string
	BuyerID         string
	SellerID        string
	Amount          int64
	Status          OrderStatus
	ShippingAddress string
	Carrier         string
	TrackingNumber  string
	ShippedAt       *time.Time
	DeliveredAt     *time.Time
	CreatedAt       time.Time
	UpdatedAt       time.Time
}