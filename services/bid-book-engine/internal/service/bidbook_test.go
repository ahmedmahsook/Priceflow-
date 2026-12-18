
package service

import (
	"fmt"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestBidBook_ConcurrentPush_Invariants(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(time.Hour))

	const n = 100
	var wg sync.WaitGroup

	for i := 0; i < n; i++ {
		wg.Add(1)

		go func(i int) {
			defer wg.Done()

			bid := &Bid{
				BidID:       fmt.Sprintf("bid-%d", i),
				BidderID:    fmt.Sprintf("user-%d", i),
				ItemID:      "item1",
				Price:       int64(100 + i),
				Status:      BidStatusActive,
				SubmittedAt: time.Now(),
			}

			bb.SafePush(bid)
		}(i)
	}

	wg.Wait()

	if bb.SafeLen() != n {
		t.Fatalf("expected %d bids, got %d", n, bb.SafeLen())
	}

	allBids := bb.AllBids()

	if len(allBids) != n {
		t.Fatalf("expected %d bids, got %d", n, len(allBids))
	}

	// Verify heap property using a snapshot.
	for i := 1; i < len(allBids); i++ {
		parent := (i - 1) / 2

		if allBids[i].Price > allBids[parent].Price {
			t.Fatalf("heap invariant violated at index %d", i)
		}
	}
}

func TestBidBook_PushAndTop(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(time.Hour))

	bid := &Bid{
		BidID:    "bid1",
		BidderID: "user1",
		ItemID:   "item1",
		Price:    1000,
	}

	bb.SafePush(bid)

	top := bb.Top()

	if top == nil {
		t.Fatal("expected top bid, got nil")
	}

	if top.BidID != "bid1" {
		t.Fatalf("expected bid1, got %s", top.BidID)
	}
}

func TestBidBook_HighestPriceWins(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(time.Hour))

	bb.SafePush(&Bid{BidID: "bid1", Price: 1000})
	bb.SafePush(&Bid{BidID: "bid2", Price: 1500})
	bb.SafePush(&Bid{BidID: "bid3", Price: 1200})

	top := bb.Top()

	if top == nil {
		t.Fatal("expected top bid")
	}

	if top.Price != 1500 {
		t.Fatalf("expected highest price 1500, got %d", top.Price)
	}
}

func TestBidBook_EarlierSubmissionTimeWins(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(time.Hour))

	now := time.Now()

	bb.SafePush(&Bid{
		BidID:       "bid1",
		Price:       1000,
		SubmittedAt: now.Add(time.Second),
	})

	bb.SafePush(&Bid{
		BidID:       "bid2",
		Price:       1000,
		SubmittedAt: now,
	})

	top := bb.Top()

	if top == nil {
		t.Fatal("expected top bid")
	}

	if top.BidID != "bid2" {
		t.Fatalf("expected earlier bid2, got %s", top.BidID)
	}
}

func TestBidBook_LowerSequenceWins(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(time.Hour))

	now := time.Now()

	bb.SafePush(&Bid{
		BidID:       "bid1",
		Price:       1000,
		SubmittedAt: now,
		SequenceNo:  2,
	})

	bb.SafePush(&Bid{
		BidID:       "bid2",
		Price:       1000,
		SubmittedAt: now,
		SequenceNo:  1,
	})

	top := bb.Top()

	if top == nil {
		t.Fatal("expected top bid")
	}

	if top.BidID != "bid2" {
		t.Fatalf("expected lower sequence bid2, got %s", top.BidID)
	}
}

func TestBidBook_RemoveBid(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(time.Hour))

	bid := &Bid{
		BidID: "bid1",
		Price: 1000,
	}

	bb.SafePush(bid)
	bb.SafeRemove(bid)

	if bb.SafeLen() != 0 {
		t.Fatalf("expected empty book, got %d bids", bb.SafeLen())
	}

	if _, exists := bb.Find("bid1"); exists {
		t.Fatal("expected bid1 not to exist")
	}
}

func TestBidBook_OpenCloseLifecycle(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(time.Hour))

	newCloseAt := time.Now().Add(time.Hour)
	bb.SafeOpen(newCloseAt)

	if bb.SafeGetStatus() != AuctionStatusOpen {
		t.Fatalf("expected open status, got %v", bb.SafeGetStatus())
	}

	// Move the close time into the past so SafeClose can succeed.
	past := time.Now().Add(-time.Second)
	bb.SafeOpen(past)

	closed, alreadyClosed, reason := bb.SafeClose(past)

	if !closed {
		t.Fatalf("expected auction to close, got reason: %s", reason)
	}

	if alreadyClosed {
		t.Fatal("did not expect alreadyClosed")
	}

	if bb.SafeGetStatus() != AuctionStatusClosed {
		t.Fatalf("expected closed status, got %v", bb.SafeGetStatus())
	}
}

func TestBidBook_CloseBeforeCloseTime(t *testing.T) {
	closeAt := time.Now().Add(time.Hour)
	bb := NewBidBook("item1", closeAt)

	closed, alreadyClosed, reason := bb.SafeClose(closeAt)

	if closed {
		t.Fatal("expected auction not to close before close time")
	}

	if alreadyClosed {
		t.Fatal("did not expect alreadyClosed")
	}

	if reason == "" {
		t.Fatal("expected a reason for not closing")
	}

	if bb.SafeGetStatus() != AuctionStatusOpen {
		t.Fatal("auction status should remain open")
	}
}

func TestBidBook_MaybeExtendClose(t *testing.T) {
	t.Run("extends within extension window", func(t *testing.T) {
		closeAt := time.Now().Add(10 * time.Second)
		bb := NewBidBook("item1", closeAt)

		now := time.Now()
		extended, newCloseAt := bb.MaybeExtendClose(now)

		if !extended {
			t.Fatal("expected close time to extend")
		}

		if !newCloseAt.After(closeAt) {
			t.Fatal("expected new close time to be later")
		}
	})

	t.Run("does not extend outside extension window", func(t *testing.T) {
		closeAt := time.Now().Add(time.Minute)
		bb := NewBidBook("item1", closeAt)

		now := time.Now()
		extended, newCloseAt := bb.MaybeExtendClose(now)

		if extended {
			t.Fatal("expected close time not to extend")
		}

		if !newCloseAt.Equal(closeAt) {
			t.Fatal("close time should remain unchanged")
		}
	})

	t.Run("does not extend at exact boundary", func(t *testing.T) {
		now := time.Now()
		closeAt := now.Add(bbExtensionWindowForTest())

		bb := NewBidBook("item1", closeAt)

		extended, _ := bb.MaybeExtendClose(now)

		if extended {
			t.Fatal("expected no extension at exact boundary")
		}
	})
}

func bbExtensionWindowForTest() time.Duration {
	return 30 * time.Second
}

func TestBidBook_RemoveTopBid(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(time.Hour))

	bid1 := &Bid{BidID: "bid1", Price: 1000}
	bid2 := &Bid{BidID: "bid2", Price: 1500}

	bb.SafePush(bid1)
	bb.SafePush(bid2)

	bb.SafeRemove(bid2)

	top := bb.Top()

	if top == nil {
		t.Fatal("expected remaining bid")
	}

	if top.BidID != "bid1" {
		t.Fatalf("expected bid1 to become top, got %s", top.BidID)
	}
}

func TestBidBook_RemoveLastBid(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(time.Hour))

	bid := &Bid{BidID: "bid1", Price: 1000}
	bb.SafePush(bid)

	bb.SafeRemove(bid)

	if bb.Top() != nil {
		t.Fatal("expected no top bid after removing last bid")
	}
}

func TestBidBook_ConcurrentPlaceBid_Atomicity(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(5*time.Minute))
	now := time.Now()

	initial := &Bid{
		BidID:    "initial",
		BidderID: "user-initial",
		ItemID:   "item1",
		Price:    1000,
	}

	result := bb.TryPlaceBid(initial, now)

	if !result.Accepted {
		t.Fatal("expected initial bid to be accepted")
	}

	const numberOfBids = 100

	var wg sync.WaitGroup
	var accepted atomic.Int64

	start := make(chan struct{})

	for i := 0; i < numberOfBids; i++ {
		wg.Add(1)

		go func(n int) {
			defer wg.Done()

			<-start

			bid := &Bid{
				BidID:    fmt.Sprintf("bid-%d", n),
				BidderID: fmt.Sprintf("user-%d", n),
				ItemID:   "item1",
				Price:    int64(1001 + n),
			}

			result := bb.TryPlaceBid(bid, time.Now())

			if result.Accepted {
				accepted.Add(1)
			}
		}(i)
	}

	close(start)
	wg.Wait()

	top := bb.Top()

	if top == nil {
		t.Fatal("expected a top bid")
	}

if top.Price != 1100 {
    t.Fatalf("expected highest price 1100, got %d", top.Price)
}

	if top.BidID != "bid-99" {
		t.Fatalf("expected bid-99 to be highest, got %s", top.BidID)
	}

	allBids := bb.AllBids()

	if int64(len(allBids)) != accepted.Load()+1 {
		t.Fatalf(
			"expected %d bids, got %d",
			accepted.Load()+1,
			len(allBids),
		)
	}

	activeCount := 0

	for _, bid := range allBids {
		if bid.Status == BidStatusActive {
			activeCount++
		}
	}

	if activeCount != 1 {
		t.Fatalf("expected exactly 1 active bid, got %d", activeCount)
	}

	if top.Status != BidStatusActive {
		t.Fatalf("expected top bid to be active, got %v", top.Status)
	}

	t.Logf(
		"Concurrent bidding passed: %d accepted, %d rejected, highest bid: %d",
		accepted.Load(),
		int64(numberOfBids)-accepted.Load(),
		top.Price,
	)
}
