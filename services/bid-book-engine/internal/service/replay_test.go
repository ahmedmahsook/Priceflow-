package service

import (
	"testing"
	"time"
)

func TestReplayBidBook_SingleBid(t *testing.T) {
	submittedAt := time.Date(2026, 8, 18, 10, 0, 0, 0, time.UTC)

	events := []BidPlacedEvent{
		{
			BidID:       "bid-1",
			BidderID:    "user-1",
			ItemID:      "auction-1",
			Price:       500,
			SubmittedAt: submittedAt,
			SequenceNo:  1,
		},
	}

	book := ReplayBidBook(
		"auction-1",
		submittedAt.Add(time.Hour),
		events,
	)

	if book.SafeLen() != 1 {
		t.Fatalf("expected 1 bid, got %d", book.SafeLen())
	}

	top := book.Top()
	if top == nil {
		t.Fatal("expected top bid, got nil")
	}

	if top.BidID != "bid-1" {
		t.Fatalf("expected bid-1, got %s", top.BidID)
	}

	if top.Price != 500 {
		t.Fatalf("expected price 500, got %d", top.Price)
	}

	if top.Status != BidStatusActive {
		t.Fatalf("expected active status, got %v", top.Status)
	}
}

func TestReplayBidBook_HighestPriceWins(t *testing.T) {
	baseTime := time.Date(2026, 8, 18, 10, 0, 0, 0, time.UTC)

	events := []BidPlacedEvent{
		{
			BidID:       "bid-1",
			BidderID:    "user-1",
			ItemID:      "auction-1",
			Price:       500,
			SubmittedAt: baseTime,
			SequenceNo:  1,
		},
		{
			BidID:       "bid-2",
			BidderID:    "user-2",
			ItemID:      "auction-1",
			Price:       700,
			SubmittedAt: baseTime.Add(time.Second),
			SequenceNo:  2,
		},
		{
			BidID:       "bid-3",
			BidderID:    "user-3",
			ItemID:      "auction-1",
			Price:       600,
			SubmittedAt: baseTime.Add(2 * time.Second),
			SequenceNo:  3,
		},
	}

	book := ReplayBidBook(
		"auction-1",
		baseTime.Add(time.Hour),
		events,
	)

	top := book.Top()
	if top == nil {
		t.Fatal("expected top bid, got nil")
	}

	if top.BidID != "bid-2" {
		t.Fatalf("expected bid-2 as top, got %s", top.BidID)
	}

	if top.Price != 700 {
		t.Fatalf("expected top price 700, got %d", top.Price)
	}
}

func TestReplayBidBook_SamePriceEarlierTimestampWins(t *testing.T) {
	baseTime := time.Date(2026, 8, 18, 10, 0, 0, 0, time.UTC)

	events := []BidPlacedEvent{
		{
			BidID:       "bid-later",
			BidderID:    "user-1",
			ItemID:      "auction-1",
			Price:       500,
			SubmittedAt: baseTime.Add(2 * time.Second),
			SequenceNo:  2,
		},
		{
			BidID:       "bid-earlier",
			BidderID:    "user-2",
			ItemID:      "auction-1",
			Price:       500,
			SubmittedAt: baseTime,
			SequenceNo:  1,
		},
	}

	book := ReplayBidBook(
		"auction-1",
		baseTime.Add(time.Hour),
		events,
	)

	top := book.Top()
	if top == nil {
		t.Fatal("expected top bid, got nil")
	}

	if top.BidID != "bid-earlier" {
		t.Fatalf("expected bid-earlier as top, got %s", top.BidID)
	}
}

func TestReplayBidBook_SamePriceAndTimestampLowerSequenceWins(t *testing.T) {
	submittedAt := time.Date(2026, 8, 18, 10, 0, 0, 0, time.UTC)

	events := []BidPlacedEvent{
		{
			BidID:       "bid-seq-2",
			BidderID:    "user-2",
			ItemID:      "auction-1",
			Price:       500,
			SubmittedAt: submittedAt,
			SequenceNo:  2,
		},
		{
			BidID:       "bid-seq-1",
			BidderID:    "user-1",
			ItemID:      "auction-1",
			Price:       500,
			SubmittedAt: submittedAt,
			SequenceNo:  1,
		},
	}

	book := ReplayBidBook(
		"auction-1",
		submittedAt.Add(time.Hour),
		events,
	)

	top := book.Top()
	if top == nil {
		t.Fatal("expected top bid, got nil")
	}

	if top.BidID != "bid-seq-1" {
		t.Fatalf("expected bid-seq-1 as top, got %s", top.BidID)
	}
}

func TestReplayBidBook_RestoresSequenceCounter(t *testing.T) {
	baseTime := time.Date(2026, 8, 18, 10, 0, 0, 0, time.UTC)

	events := []BidPlacedEvent{
		{
			BidID:       "bid-4",
			BidderID:    "user-4",
			ItemID:      "auction-1",
			Price:       400,
			SubmittedAt: baseTime,
			SequenceNo:  4,
		},
		{
			BidID:       "bid-7",
			BidderID:    "user-7",
			ItemID:      "auction-1",
			Price:       700,
			SubmittedAt: baseTime.Add(time.Second),
			SequenceNo:  7,
		},
		{
			BidID:       "bid-5",
			BidderID:    "user-5",
			ItemID:      "auction-1",
			Price:       500,
			SubmittedAt: baseTime.Add(2 * time.Second),
			SequenceNo:  5,
		},
	}

	book := ReplayBidBook(
		"auction-1",
		baseTime.Add(time.Hour),
		events,
	)

	if book.seqCounter != 7 {
		t.Fatalf("expected seqCounter 7, got %d", book.seqCounter)
	}

	// Push a new bid with no sequence number.
	newBid := &Bid{
		BidID:       "bid-new",
		BidderID:    "user-new",
		ItemID:      "auction-1",
		Price:       800,
		SubmittedAt: baseTime.Add(3 * time.Second),
		Status:      BidStatusActive,
	}

	book.SafePush(newBid)

	if newBid.SequenceNo != 8 {
		t.Fatalf("expected new bid sequence 8, got %d", newBid.SequenceNo)
	}
}

func TestReplayBidBook_EmptyEvents(t *testing.T) {
	closeAt := time.Date(2026, 8, 18, 23, 59, 0, 0, time.UTC)

	book := ReplayBidBook(
		"auction-1",
		closeAt,
		nil,
	)

	if book.SafeLen() != 0 {
		t.Fatalf("expected empty book, got %d bids", book.SafeLen())
	}

	if book.Top() != nil {
		t.Fatal("expected no top bid")
	}

	if !book.CloseAt.Equal(closeAt) {
		t.Fatalf("expected close time %v, got %v", closeAt, book.CloseAt)
	}
}

func TestReplayBidBook_Deterministic(t *testing.T) {
	baseTime := time.Date(2026, 8, 18, 10, 0, 0, 0, time.UTC)

	events := []BidPlacedEvent{
		{
			BidID:       "bid-1",
			BidderID:    "user-1",
			ItemID:      "auction-1",
			Price:       500,
			SubmittedAt: baseTime.Add(2 * time.Second),
			SequenceNo:  2,
		},
		{
			BidID:       "bid-2",
			BidderID:    "user-2",
			ItemID:      "auction-1",
			Price:       700,
			SubmittedAt: baseTime,
			SequenceNo:  1,
		},
		{
			BidID:       "bid-3",
			BidderID:    "user-3",
			ItemID:      "auction-1",
			Price:       600,
			SubmittedAt: baseTime.Add(time.Second),
			SequenceNo:  3,
		},
	}

	book1 := ReplayBidBook(
		"auction-1",
		baseTime.Add(time.Hour),
		events,
	)

	book2 := ReplayBidBook(
		"auction-1",
		baseTime.Add(time.Hour),
		events,
	)

	top1 := book1.Top()
	top2 := book2.Top()

	if top1 == nil || top2 == nil {
		t.Fatal("expected both books to have a top bid")
	}

	if top1.BidID != top2.BidID {
		t.Fatalf(
			"replay is not deterministic: book1=%s book2=%s",
			top1.BidID,
			top2.BidID,
		)
	}

	if top1.Price != top2.Price {
		t.Fatalf(
			"replay is not deterministic: book1 price=%d book2 price=%d",
			top1.Price,
			top2.Price,
		)
	}

	if top1.SequenceNo != top2.SequenceNo {
		t.Fatalf(
			"replay is not deterministic: book1 seq=%d book2 seq=%d",
			top1.SequenceNo,
			top2.SequenceNo,
		)
	}
}
