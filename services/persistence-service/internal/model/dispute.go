package model

import "time"

type DisputeStatus string

const (
	DisputeStatusOpen           DisputeStatus = "OPEN"
	DisputeStatusUnderReview    DisputeStatus = "UNDER_REVIEW"
	DisputeStatusResolvedRefund DisputeStatus = "RESOLVED_REFUND"
	DisputeStatusResolvedSeller DisputeStatus = "RESOLVED_SELLER"
	DisputeStatusCancelled      DisputeStatus = "CANCELLED"
)

type Dispute struct {
	DisputeID   string
	OrderID     string
	AuctionID   string
	BuyerID     string
	SellerID    string
	Reason      string
	Description string
	Status      DisputeStatus
	Resolution  *string
	ResolvedBy  *string
	ResolvedAt  *time.Time
	CreatedAt   time.Time
	UpdatedAt   time.Time
}