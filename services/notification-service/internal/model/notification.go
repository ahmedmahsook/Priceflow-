package model

import "time"

type Notification struct {
	NotificationID string
	UserID         string
	Type           string
	Title          string
	Message        string
	ReferenceType  string
	ReferenceID    string
	IsRead         bool
	CreatedAt      time.Time
}
