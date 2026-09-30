package config

import (
	"fmt"
	"os"

	"github.com/joho/godotenv"
)

type Config struct {
	Port              string
	DatabaseURL       string
	RazorpayKeyID     string
	RazorpayKeySecret string
	WalletServiceAddr string
}

func Load() (*Config, error) {
	_ = godotenv.Load(".env")

	cfg := &Config{
		Port:              getEnv("PAYMENT_SERVICE_PORT", "50056"),
		DatabaseURL:       os.Getenv("PAYMENT_DATABASE_URL"),
		RazorpayKeyID:     os.Getenv("RAZORPAY_KEY_ID"),
		RazorpayKeySecret: os.Getenv("RAZORPAY_KEY_SECRET"),
		WalletServiceAddr: getEnv("WALLET_SERVICE_ADDR", "localhost:50054"),
	}

	if cfg.DatabaseURL == "" {
		return nil, fmt.Errorf("PAYMENT_DATABASE_URL is required")
	}

	if cfg.RazorpayKeyID == "" {
		return nil, fmt.Errorf("RAZORPAY_KEY_ID is required")
	}

	if cfg.RazorpayKeySecret == "" {
		return nil, fmt.Errorf("RAZORPAY_KEY_SECRET is required")
	}

	return cfg, nil
}

func getEnv(key string, fallback string) string {
	value := os.Getenv(key)

	if value == "" {
		return fallback
	}

	return value
}