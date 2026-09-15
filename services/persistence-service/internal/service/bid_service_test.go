package service

import (
	"context"
	"testing"
	"time"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/database"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
)

func TestPlaceBidWithEvent_SavesBidAndEvent(t *testing.T) {
	ctx := context.Background()

	dbURL := "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	bidID := "test-bid-atomic-1"
	eventID := "00000000-0000-0000-0000-000000000001"

	// Clean up data left behind by a previous failed test run.
	_, _ = pool.Exec(ctx, "DELETE FROM events WHERE event_id = $1", eventID)
	_, _ = pool.Exec(ctx, "DELETE FROM bids WHERE bid_id = $1", bidID)

	// Clean up test data after the test.
	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM events WHERE event_id = $1", eventID)
		_, _ = pool.Exec(ctx, "DELETE FROM bids WHERE bid_id = $1", bidID)
	})

	bid := &model.Bid{
		ID:          bidID,
		ItemID:      "00000000-0000-0000-0000-000000000002",
		BidderID:    "test-bidder",
		Price:       1000,
		Status:      "active",
		SequenceNo:  1,
		SubmittedAt: time.Now(),
	}

	event := &model.Event{
		EventID:   eventID,
		EventType: "BID_PLACED",
		BidID:     bidID,
		AuctionID: "00000000-0000-0000-0000-000000000002",
		Payload:   []byte(`{"price":1000}`),
		CreatedAt: time.Now(),
	}

	service := NewBidService(pool)

	err = service.PlaceBidWithEvent(ctx, bid, event)
	if err != nil {
		t.Fatalf("PlaceBidWithEvent failed: %v", err)
	}

	var bidCount int
	err = pool.QueryRow(
		ctx,
		"SELECT COUNT(*) FROM bids WHERE bid_id = $1",
		bidID,
	).Scan(&bidCount)
	if err != nil {
		t.Fatal(err)
	}

	if bidCount != 1 {
		t.Fatalf("expected bid to exist, got %d rows", bidCount)
	}

	var eventCount int
	err = pool.QueryRow(
		ctx,
		"SELECT COUNT(*) FROM events WHERE event_id = $1",
		eventID,
	).Scan(&eventCount)
	if err != nil {
		t.Fatal(err)
	}

	if eventCount != 1 {
		t.Fatalf("expected event to exist, got %d rows", eventCount)
	}
}

func TestPlaceBidWithEvent_RollsBackWhenEventFails(t *testing.T) {
	ctx := context.Background()

	dbURL := "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	bidID := "test-bid-rollback-1"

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
		Price:       1000,
		Status:      "active",
		SequenceNo:  1,
		SubmittedAt: time.Now(),
	}

	event := &model.Event{
		EventID:   "not-a-valid-uuid",
		EventType: "BID_PLACED",
		BidID:     bidID,
		AuctionID: "00000000-0000-0000-0000-000000000002",
		Payload:   []byte(`{"price":1000}`),
		CreatedAt: time.Now(),
	}

	service := NewBidService(pool)

	err = service.PlaceBidWithEvent(ctx, bid, event)

	if err == nil {
		t.Fatal("expected PlaceBidWithEvent to fail")
	}

	var bidCount int

	err = pool.QueryRow(
		ctx,
		"SELECT COUNT(*) FROM bids WHERE bid_id = $1",
		bidID,
	).Scan(&bidCount)

	if err != nil {
		t.Fatal(err)
	}

	if bidCount != 0 {
		t.Fatalf("expected bid to be rolled back, got %d rows", bidCount)
	}
}

func TestCancelBidWithEvent_UpdatesBidAndSavesEvent(t *testing.T) {
	ctx := context.Background()

	dbURL := "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	bidID := "test-bid-cancel-1"
	eventID := "00000000-0000-0000-0000-000000000003"
	auctionID := "00000000-0000-0000-0000-000000000002"

	// Clean up data left behind by a previous failed test run.
	_, _ = pool.Exec(ctx, "DELETE FROM events WHERE event_id = $1", eventID)
	_, _ = pool.Exec(ctx, "DELETE FROM bids WHERE bid_id = $1", bidID)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM events WHERE event_id = $1", eventID)
		_, _ = pool.Exec(ctx, "DELETE FROM bids WHERE bid_id = $1", bidID)
	})

	// Create the bid that we are going to cancel.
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
		auctionID,
		"test-bidder",
		1000,
		"active",
		1,
		time.Now(),
	)
	if err != nil {
		t.Fatal(err)
	}

	event := &model.Event{
		EventID:   eventID,
		EventType: "BID_CANCELLED",
		BidID:     bidID,
		AuctionID: auctionID,
		Payload:   []byte(`{}`),
		CreatedAt: time.Now(),
	}

	service := NewBidService(pool)

	err = service.CancelBidWithEvent(
		ctx,
		bidID,
		"cancelled",
		event,
	)
	if err != nil {
		t.Fatalf("CancelBidWithEvent failed: %v", err)
	}

	// Verify the bid status changed.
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
		t.Fatalf("expected bid status cancelled, got %q", status)
	}

	// Verify the cancellation event was persisted.
	var eventCount int

	err = pool.QueryRow(
		ctx,
		"SELECT COUNT(*) FROM events WHERE event_id = $1",
		eventID,
	).Scan(&eventCount)

	if err != nil {
		t.Fatal(err)
	}

	if eventCount != 1 {
		t.Fatalf("expected cancellation event to exist, got %d rows", eventCount)
	}
}

func TestCancelBidWithEvent_RollsBackWhenEventFails(t *testing.T) {
	ctx := context.Background()

	dbURL := "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	bidID := "test-bid-cancel-rollback-1"
	auctionID := "00000000-0000-0000-0000-000000000002"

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
		auctionID,
		"test-bidder",
		1000,
		"active",
		1,
		time.Now(),
	)
	if err != nil {
		t.Fatal(err)
	}

	// Invalid UUID forces SaveEvent() to fail.
	event := &model.Event{
		EventID:   "not-a-valid-uuid",
		EventType: "BID_CANCELLED",
		BidID:     bidID,
		AuctionID: auctionID,
		Payload:   []byte(`{}`),
		CreatedAt: time.Now(),
	}

	service := NewBidService(pool)

	err = service.CancelBidWithEvent(
		ctx,
		bidID,
		"cancelled",
		event,
	)

	if err == nil {
		t.Fatal("expected CancelBidWithEvent to fail")
	}

	// The transaction should have rolled back the status update.
	var status string

	err = pool.QueryRow(
		ctx,
		"SELECT status FROM bids WHERE bid_id = $1",
		bidID,
	).Scan(&status)

	if err != nil {
		t.Fatal(err)
	}

	if status != "active" {
		t.Fatalf("expected bid status to remain active after rollback, got %q", status)
	}
}
