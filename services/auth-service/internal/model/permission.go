package model

import "time"

type Permission struct {
	ID          string
	Name        string
	Description string
	CreatedAt   time.Time
}