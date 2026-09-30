package model

import "time"

type User struct {
	ID           string
	Email        string
	Username     string
	Name         string
	PasswordHash string
	IsAdmin      bool
	CreatedAt    time.Time
}