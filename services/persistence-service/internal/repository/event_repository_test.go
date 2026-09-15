package repository

import (
	"context"
	"encoding/json"
	"reflect"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/database"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
)

func TestSaveEvent_SavesEvent(t *testing.T) {
	ctx := context.Background()

	dbURL := "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	// Generate unique IDs so repeated test runs don't collide.
	bidID := "test-event-bid-" + uuid.NewString()
	eventID := uuid.NewString()
	auctionID := uuid.NewString()

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx,
			"DELETE FROM events WHERE event_id = $1",
			eventID,
		)

		_, _ = pool.Exec(ctx,
			"DELETE FROM bids WHERE bid_id = $1",
			bidID,
		)
	})

	// Create the bid required by the events.bid_id foreign key.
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
		2000,
		"active",
		1,
		time.Now(),
	)
	if err != nil {
		t.Fatal(err)
	}

	createdAt := time.Now()

	event := &model.Event{
		EventID:   eventID,
		EventType: "BID_PLACED",
		BidID:     bidID,
		AuctionID: auctionID,
		Payload:   []byte(`{"price":2000}`),
		CreatedAt: createdAt,
	}

	repo := NewEventRepository(pool)

	err = repo.SaveEvent(ctx, event)
	if err != nil {
		t.Fatalf("SaveEvent failed: %v", err)
	}

	var (
		eventType      string
		savedBidID     string
		savedAuctionID string
		payload        []byte
	)

	err = pool.QueryRow(
		ctx,
		`SELECT event_type, bid_id, auction_id, payload
		 FROM events
		 WHERE event_id = $1`,
		eventID,
	).Scan(
		&eventType,
		&savedBidID,
		&savedAuctionID,
		&payload,
	)

	if err != nil {
		t.Fatal(err)
	}

	if eventType != event.EventType {
		t.Fatalf(
			"expected event_type %q, got %q",
			event.EventType,
			eventType,
		)
	}

	if savedBidID != event.BidID {
		t.Fatalf(
			"expected bid_id %q, got %q",
			event.BidID,
			savedBidID,
		)
	}

	if savedAuctionID != event.AuctionID {
		t.Fatalf(
			"expected auction_id %q, got %q",
			event.AuctionID,
			savedAuctionID,
		)
	}

	// JSONB may normalize whitespace/formatting, so compare
	// the JSON structures rather than the raw strings.
	var expectedPayload map[string]any
	var actualPayload map[string]any

	if err := json.Unmarshal(event.Payload, &expectedPayload); err != nil {
		t.Fatal(err)
	}

	if err := json.Unmarshal(payload, &actualPayload); err != nil {
		t.Fatal(err)
	}

	if !reflect.DeepEqual(expectedPayload, actualPayload) {
		t.Fatalf(
			"expected payload %v, got %v",
			expectedPayload,
			actualPayload,
		)
	}
}
func TestSaveEvent_RejectsDuplicateEventID(t *testing.T) {
	ctx := context.Background()

	dbURL := "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	bidID := "test-duplicate-event-bid-" + uuid.NewString()
	eventID := uuid.NewString()
	auctionID := uuid.NewString()

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx,
			"DELETE FROM events WHERE event_id = $1",
			eventID,
		)

		_, _ = pool.Exec(ctx,
			"DELETE FROM bids WHERE bid_id = $1",
			bidID,
		)
	})

	// Create the bid required by the foreign key.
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
		2000,
		"active",
		1,
		time.Now(),
	)
	if err != nil {
		t.Fatal(err)
	}

	event := &model.Event{
		EventID:   eventID,
		EventType: "BID_PLACED",
		BidID:     bidID,
		AuctionID: auctionID,
		Payload:   []byte(`{"price":2000}`),
		CreatedAt: time.Now(),
	}

	repo := NewEventRepository(pool)

	// First save should succeed.
	if err := repo.SaveEvent(ctx, event); err != nil {
		t.Fatalf("first SaveEvent failed: %v", err)
	}

	// Second save with the same event ID should fail.
	err = repo.SaveEvent(ctx, event)
	if err == nil {
		t.Fatal("expected duplicate event ID to fail, but it succeeded")
	}
}
func TestListEvents_ReturnsEventsInOrder(t *testing.T) {
	ctx := context.Background()

	dbURL := "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	bidID := "test-list-events-bid-" + uuid.NewString()
	auctionID := uuid.NewString()
	eventID1 := uuid.NewString()
	eventID2 := uuid.NewString()

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx,
			"DELETE FROM events WHERE event_id = ANY($1)",
			[]string{eventID1, eventID2},
		)

		_, _ = pool.Exec(ctx,
			"DELETE FROM bids WHERE bid_id = $1",
			bidID,
		)
	})

	// Create the bid required by the foreign key.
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
		2000,
		"active",
		1,
		time.Now(),
	)
	if err != nil {
		t.Fatal(err)
	}

	now := time.Now()

	event1 := &model.Event{
		EventID:   eventID1,
		EventType: "BID_PLACED",
		BidID:     bidID,
		AuctionID: auctionID,
		Payload:   []byte(`{"price":2000}`),
		CreatedAt: now.Add(-2 * time.Minute),
	}

	event2 := &model.Event{
		EventID:   eventID2,
		EventType: "BID_CANCELLED",
		BidID:     bidID,
		AuctionID: auctionID,
		Payload:   []byte(`{"reason":"test"}`),
		CreatedAt: now.Add(-1 * time.Minute),
	}

	repo := NewEventRepository(pool)

	if err := repo.SaveEvent(ctx, event1); err != nil {
		t.Fatalf("saving event1 failed: %v", err)
	}

	if err := repo.SaveEvent(ctx, event2); err != nil {
		t.Fatalf("saving event2 failed: %v", err)
	}

	events, err := repo.ListEvents(
		ctx,
		[]string{auctionID},
		[]string{"BID_PLACED", "BID_CANCELLED"},
	)
	if err != nil {
		t.Fatalf("ListEvents failed: %v", err)
	}

	if len(events) != 2 {
		t.Fatalf("expected 2 events, got %d", len(events))
	}

	if events[0].EventID != eventID1 {
		t.Fatalf("expected first event %s, got %s",
			eventID1, events[0].EventID)
	}

	if events[1].EventID != eventID2 {
		t.Fatalf("expected second event %s, got %s",
			eventID2, events[1].EventID)
	}
}
func TestListEvents_FiltersByEventType(t *testing.T) {
	ctx := context.Background()

	dbURL := "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	bidID := "test-filter-events-bid-" + uuid.NewString()
	auctionID := uuid.NewString()
	eventID1 := uuid.NewString()
	eventID2 := uuid.NewString()
	eventID3 := uuid.NewString()

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx,
			"DELETE FROM events WHERE event_id = ANY($1)",
			[]string{eventID1, eventID2, eventID3},
		)

		_, _ = pool.Exec(ctx,
			"DELETE FROM bids WHERE bid_id = $1",
			bidID,
		)
	})

	// Create the bid required by the foreign key.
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
		2000,
		"active",
		1,
		time.Now(),
	)
	if err != nil {
		t.Fatal(err)
	}

	now := time.Now()

	events := []*model.Event{
		{
			EventID:   eventID1,
			EventType: "BID_PLACED",
			BidID:     bidID,
			AuctionID: auctionID,
			Payload:   []byte(`{"price":2000}`),
			CreatedAt: now.Add(-3 * time.Minute),
		},
		{
			EventID:   eventID2,
			EventType: "BID_CANCELLED",
			BidID:     bidID,
			AuctionID: auctionID,
			Payload:   []byte(`{"reason":"test"}`),
			CreatedAt: now.Add(-2 * time.Minute),
		},
		{
			EventID:   eventID3,
			EventType: "BID_PLACED",
			BidID:     bidID,
			AuctionID: auctionID,
			Payload:   []byte(`{"price":3000}`),
			CreatedAt: now.Add(-1 * time.Minute),
		},
	}

	repo := NewEventRepository(pool)

	for _, event := range events {
		if err := repo.SaveEvent(ctx, event); err != nil {
			t.Fatalf("saving event failed: %v", err)
		}
	}

	result, err := repo.ListEvents(
		ctx,
		[]string{auctionID},
		[]string{"BID_PLACED"},
	)
	if err != nil {
		t.Fatalf("ListEvents failed: %v", err)
	}

	if len(result) != 2 {
		t.Fatalf("expected 2 BID_PLACED events, got %d", len(result))
	}

	if result[0].EventID != eventID1 {
		t.Fatalf("expected first event %s, got %s",
			eventID1, result[0].EventID)
	}

	if result[1].EventID != eventID3 {
		t.Fatalf("expected second event %s, got %s",
			eventID3, result[1].EventID)
	}

	for _, event := range result {
		if event.EventType != "BID_PLACED" {
			t.Fatalf(
				"expected only BID_PLACED events, got %s",
				event.EventType,
			)
		}
	}
}
func TestListEvents_DoesNotReturnEventsFromOtherAuction(t *testing.T) {
	ctx := context.Background()

	dbURL := "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()

	bidID := "test-other-auction-bid-" + uuid.NewString()
	auctionID := uuid.NewString()
	otherAuctionID := uuid.NewString()
	eventID := uuid.NewString()

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx,
			"DELETE FROM events WHERE event_id = $1",
			eventID,
		)

		_, _ = pool.Exec(ctx,
			"DELETE FROM bids WHERE bid_id = $1",
			bidID,
		)
	})

	// Create the bid required by the foreign key.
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
		2000,
		"active",
		1,
		time.Now(),
	)
	if err != nil {
		t.Fatal(err)
	}

	event := &model.Event{
		EventID:   eventID,
		EventType: "BID_PLACED",
		BidID:     bidID,
		AuctionID: auctionID,
		Payload:   []byte(`{"price":2000}`),
		CreatedAt: time.Now(),
	}

	repo := NewEventRepository(pool)

	if err := repo.SaveEvent(ctx, event); err != nil {
		t.Fatalf("SaveEvent failed: %v", err)
	}

	// Ask for events belonging to a different auction.
	events, err := repo.ListEvents(
		ctx,
		[]string{otherAuctionID},
		[]string{"BID_PLACED"},
	)
	if err != nil {
		t.Fatalf("ListEvents failed: %v", err)
	}

	if len(events) != 0 {
		t.Fatalf(
			"expected 0 events for other auction, got %d",
			len(events),
		)
	}
}
