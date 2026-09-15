package repository

import (
	"context"
	"testing"
	"time"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/database"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
)

func TestSaveBid_SavesBid(t *testing.T) {
	ctx := context.Background()

	dbURL := "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	bidID := "test-repo-bid-1"

	// Clean up data left behind by a previous failed test run.
	_, _ = pool.Exec(ctx,
		"DELETE FROM bids WHERE bid_id = $1",
		bidID,
	)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx,
			"DELETE FROM bids WHERE bid_id = $1",
			bidID,
		)
	})

	bid := &model.Bid{
		ID:          bidID,
		ItemID:      "00000000-0000-0000-0000-000000000002",
		BidderID:    "test-bidder",
		Price:       2500,
		Status:      "active",
		SequenceNo:  5,
		SubmittedAt: time.Now(),
	}

	repo := NewBidRepository(pool)

	err = repo.SaveBid(ctx, bid)
	if err != nil {
		t.Fatalf("SaveBid failed: %v", err)
	}

	var (
		itemID     string
		bidderID   string
		price      int64
		status     string
		sequenceNo int64
	)

	err = pool.QueryRow(
		ctx,
		`SELECT item_id, bidder_id, price, status, sequence_no
		 FROM bids
		 WHERE bid_id = $1`,
		bidID,
	).Scan(
		&itemID,
		&bidderID,
		&price,
		&status,
		&sequenceNo,
	)

	if err != nil {
		t.Fatal(err)
	}

	if itemID != bid.ItemID {
		t.Fatalf("expected item_id %q, got %q", bid.ItemID, itemID)
	}

	if bidderID != bid.BidderID {
		t.Fatalf("expected bidder_id %q, got %q", bid.BidderID, bidderID)
	}

	if price != bid.Price {
		t.Fatalf("expected price %d, got %d", bid.Price, price)
	}

	if status != bid.Status {
		t.Fatalf("expected status %q, got %q", bid.Status, status)
	}

	if sequenceNo != bid.SequenceNo {
		t.Fatalf("expected sequence_no %d, got %d", bid.SequenceNo, sequenceNo)
	}
}

func TestSaveBid_RejectsDuplicateBidID(t *testing.T) {
	ctx := context.Background()

	dbURL := "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	bidID := "test-repo-duplicate-bid-1"

	// Clean up data left behind by a previous failed test run.
	_, _ = pool.Exec(ctx,
		"DELETE FROM bids WHERE bid_id = $1",
		bidID,
	)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx,
			"DELETE FROM bids WHERE bid_id = $1",
			bidID,
		)
	})

	bid := &model.Bid{
		ID:          bidID,
		ItemID:      "00000000-0000-0000-0000-000000000002",
		BidderID:    "test-bidder",
		Price:       2500,
		Status:      "active",
		SequenceNo:  1,
		SubmittedAt: time.Now(),
	}

	repo := NewBidRepository(pool)

	// First insert should succeed.
	if err := repo.SaveBid(ctx, bid); err != nil {
		t.Fatalf("first SaveBid failed: %v", err)
	}

	// Second insert with the same bid_id should fail.
	err = repo.SaveBid(ctx, bid)
	if err == nil {
		t.Fatal("expected duplicate bid_id to be rejected")
	}
}

func TestUpdateStatus_UpdatesBid(t *testing.T) {
	ctx := context.Background()

	dbURL := "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	bidID := "test-repo-update-status-1"

	// Clean up data left behind by a previous failed test run.
	_, _ = pool.Exec(ctx,
		"DELETE FROM bids WHERE bid_id = $1",
		bidID,
	)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx,
			"DELETE FROM bids WHERE bid_id = $1",
			bidID,
		)
	})

	// Create an active bid.
	_, err = pool.Exec(
		ctx,
		`INSERT INTO bids (
			bid_id,
			item_id,
			bidder_id,
			price,
			status,
			sequence_no,
			submitted_at
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		bidID,
		"00000000-0000-0000-0000-000000000002",
		"test-bidder",
		1000,
		"active",
		1,
		time.Now(),
	)
	if err != nil {
		t.Fatal(err)
	}

	repo := NewBidRepository(pool)

	err = repo.UpdateStatus(ctx, bidID, "cancelled")
	if err != nil {
		t.Fatalf("UpdateStatus failed: %v", err)
	}

	var status string

	err = pool.QueryRow(
		ctx,
		"SELECT status FROM bids WHERE bid_id = $1",
		bidID,
	).Scan(&status)

	if err != nil {
		t.Fatal(err)
	}

	if status != "cancelled" {
		t.Fatalf("expected status cancelled, got %q", status)
	}
}

func TestUpdateStatus_NonexistentBid(t *testing.T) {
	ctx := context.Background()

	dbURL := "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	repo := NewBidRepository(pool)

	err = repo.UpdateStatus(
		ctx,
		"bid-that-does-not-exist",
		"cancelled",
	)

	if err != nil {
		t.Fatalf("expected no database error, got: %v", err)
	}
}
