package model

import "time"

type Wallet struct {
	UserID            string
	AvailableBalance  int64
	HeldBalance       int64
	CreatedAt         time.Time
}