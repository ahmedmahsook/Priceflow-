package service

import (
	"fmt"
	"sync"
	"testing"
	"time"
)

func TestBidBook_ConcurrentPush_Invariants(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(2*time.Minute))
	var wg sync.WaitGroup

	for i := 0; i < 100; i++ {
		wg.Add(1)
		go func(n int) {
			defer wg.Done()
			bb.SafePush(&Bid{
				BidID:       fmt.Sprintf("b%d", n),
				Price:       int64(n),
				SubmittedAt: time.Now(),
			})
		}(i)
	}

	wg.Wait()

	all := bb.AllBids()

	// 1. Count check
	if len(all) != 100 {
		t.Fatalf("expected 100 bids, got %d", len(all))
	}

	// 2. byID map matches heap count, no duplicates
	seen := make(map[string]bool)
	for _, bid := range all {
		if seen[bid.BidID] {
			t.Errorf("duplicate BidID found: %s", bid.BidID)
		}
		seen[bid.BidID] = true

		if _, ok := bb.Find(bid.BidID); !ok {
			t.Errorf("bid %s in heap but missing from byID map", bid.BidID)
		}
	}

	// 3. Heap property: every parent must satisfy Less(parent, child) vs both children
	n := len(all)
	for parent := 0; parent < n; parent++ {
		left := 2*parent + 1
		right := 2*parent + 2

		if left < n && bb.Less(left, parent) {
			t.Errorf("heap property violated: child %d (%+v) should come before parent %d (%+v)",
				left, all[left], parent, all[parent])
		}
		if right < n && bb.Less(right, parent) {
			t.Errorf("heap property violated: child %d (%+v) should come before parent %d (%+v)",
				right, all[right], parent, all[parent])
		}
	}
}

func TestBidBook_PushAndTop(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(2*time.Minute))

	bid := &Bid{
		BidID:       "bid1",
		BidderID:    "user1",
		ItemID:      "item1",
		Price:       100,
		SubmittedAt: time.Now(),
	}

	bb.SafePush(bid)

	top := bb.Top()

	if top == nil {
		t.Fatal("expected top bid, got nil")
	}

	if top.BidID != bid.BidID {
		t.Fatalf("expected top bid %s, got %s", bid.BidID, top.BidID)
	}
}
func TestBidBook_Top_HighestPrice(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(2*time.Minute))

	bb.SafePush(&Bid{
		BidID:       "bid1",
		Price:       100,
		SubmittedAt: time.Now(),
	})

	bb.SafePush(&Bid{
		BidID:       "bid2",
		Price:       300,
		SubmittedAt: time.Now(),
	})

	bb.SafePush(&Bid{
		BidID:       "bid3",
		Price:       200,
		SubmittedAt: time.Now(),
	})

	top := bb.Top()

	if top == nil {
		t.Fatal("expected top bid, got nil")
	}

	if top.BidID != "bid2" {
		t.Fatalf("expected highest bid bid2, got %s", top.BidID)
	}

	if top.Price != 300 {
		t.Fatalf("expected top price 300, got %d", top.Price)
	}
}
func TestBidBook_Top_EarlierSubmissionTimeWins(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(2*time.Minute))

	later := time.Date(2026, 1, 1, 10, 0, 2, 0, time.UTC)
	earlier := time.Date(2026, 1, 1, 10, 0, 1, 0, time.UTC)

	bb.SafePush(&Bid{
		BidID:       "bid-later",
		Price:       500,
		SubmittedAt: later,
	})

	bb.SafePush(&Bid{
		BidID:       "bid-earlier",
		Price:       500,
		SubmittedAt: earlier,
	})

	top := bb.Top()

	if top == nil {
		t.Fatal("expected top bid, got nil")
	}

	if top.BidID != "bid-earlier" {
		t.Fatalf("expected earlier bid bid-earlier, got %s", top.BidID)
	}
}
func TestBidBook_Top_LowerSequenceWins(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(2*time.Minute))

	submittedAt := time.Date(2026, 1, 1, 10, 0, 1, 0, time.UTC)

	bb.SafePush(&Bid{
		BidID:       "bid-high-seq",
		Price:       500,
		SubmittedAt: submittedAt,
		SequenceNo:  20,
	})

	bb.SafePush(&Bid{
		BidID:       "bid-low-seq",
		Price:       500,
		SubmittedAt: submittedAt,
		SequenceNo:  10,
	})

	top := bb.Top()

	if top == nil {
		t.Fatal("expected top bid, got nil")
	}

	if top.BidID != "bid-low-seq" {
		t.Fatalf("expected lower sequence bid-low-seq, got %s", top.BidID)
	}

	if top.SequenceNo != 10 {
		t.Fatalf("expected sequence number 10, got %d", top.SequenceNo)
	}
}
func TestBidBook_RemoveBid(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(2*time.Minute))

	bid1 := &Bid{
		BidID:       "bid1",
		Price:       100,
		SubmittedAt: time.Now(),
	}

	bid2 := &Bid{
		BidID:       "bid2",
		Price:       300,
		SubmittedAt: time.Now(),
	}

	bid3 := &Bid{
		BidID:       "bid3",
		Price:       200,
		SubmittedAt: time.Now(),
	}

	bb.SafePush(bid1)
	bb.SafePush(bid2)
	bb.SafePush(bid3)

	top := bb.Top()

	if top == nil {
		t.Fatal("expected top bid, got nil")
	}

	if top.BidID != "bid2" {
		t.Fatalf("expected bid2 as top before removal, got %s", top.BidID)
	}

	bb.SafeRemove(bid2)

	if _, ok := bb.Find("bid2"); ok {
		t.Fatal("expected bid2 to be removed from byID")
	}

	top = bb.Top()

	if top == nil {
		t.Fatal("expected top bid after removal, got nil")
	}

	if top.BidID != "bid3" {
		t.Fatalf("expected bid3 as top after removing bid2, got %s", top.BidID)
	}
}
func TestBidBook_OpenCloseLifecycle(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(-1*time.Second))

	// Initially the BidBook should be OPEN.
	if bb.SafeGetStatus() != AuctionStatusOpen {
		t.Fatalf("expected initial status OPEN, got %v", bb.SafeGetStatus())
	}

	// Close the auction.
	closed, alreadyClosed, reason := bb.SafeClose(bb.CloseAt)

	if !closed {
		t.Fatalf("expected auction to close, reason: %s", reason)
	}

	if alreadyClosed {
		t.Fatal("auction should not already be closed")
	}

	// Status should now be CLOSED.
	if bb.SafeGetStatus() != AuctionStatusClosed {
		t.Fatalf("expected status CLOSED, got %v", bb.SafeGetStatus())
	}

	// Closing again should be idempotent.
	closed, alreadyClosed, _ = bb.SafeClose(bb.CloseAt)

	if closed {
		t.Fatal("second close should not close again")
	}

	if !alreadyClosed {
		t.Fatal("expected second close to report already closed")
	}
}
func TestBidBook_CloseBeforeCloseTime(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(2*time.Minute))

	closed, alreadyClosed, reason := bb.SafeClose(bb.CloseAt)

	if closed {
		t.Fatal("auction should not close before CloseAt")
	}

	if alreadyClosed {
		t.Fatal("auction should not be reported as already closed")
	}

	if reason != "close time not yet reached" {
		t.Fatalf("unexpected reason: %s", reason)
	}

	if bb.SafeGetStatus() != AuctionStatusOpen {
		t.Fatalf("expected status OPEN, got %v", bb.SafeGetStatus())
	}
}
func TestBidBook_MaybeExtendClose(t *testing.T) {
	closeAt := time.Now().Add(10 * time.Second)
	bb := NewBidBook("item1", closeAt)

	bidTime := time.Now()

	extended, newCloseAt := bb.MaybeExtendClose(bidTime)

	if !extended {
		t.Fatal("expected auction close time to be extended")
	}

	expectedCloseAt := bidTime.Add(bb.ExtensionWindow)

	if !newCloseAt.Equal(expectedCloseAt) {
		t.Fatalf(
			"expected new close time %v, got %v",
			expectedCloseAt,
			newCloseAt,
		)
	}

	if !bb.CloseAt.Equal(expectedCloseAt) {
		t.Fatalf(
			"expected BidBook CloseAt to be %v, got %v",
			expectedCloseAt,
			bb.CloseAt,
		)
	}
}
func TestBidBook_MaybeExtendClose_OutsideWindow(t *testing.T) {
	closeAt := time.Now().Add(2 * time.Minute)
	bb := NewBidBook("item1", closeAt)

	bidTime := time.Now()

	extended, newCloseAt := bb.MaybeExtendClose(bidTime)

	if extended {
		t.Fatal("expected auction not to be extended outside extension window")
	}

	if !newCloseAt.Equal(closeAt) {
		t.Fatalf(
			"expected CloseAt to remain %v, got %v",
			closeAt,
			newCloseAt,
		)
	}

	if !bb.CloseAt.Equal(closeAt) {
		t.Fatalf(
			"expected BidBook CloseAt to remain %v, got %v",
			closeAt,
			bb.CloseAt,
		)
	}
}
func TestBidBook_MaybeExtendClose_AtExactBoundary(t *testing.T) {
	bidTime := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	closeAt := bidTime.Add(30 * time.Second)

	bb := NewBidBook("item1", closeAt)

	extended, newCloseAt := bb.MaybeExtendClose(bidTime)

	if extended {
		t.Fatal("expected auction not to extend at exactly 30 seconds")
	}

	if !newCloseAt.Equal(closeAt) {
		t.Fatalf(
			"expected CloseAt to remain %v, got %v",
			closeAt,
			newCloseAt,
		)
	}
}
func TestBidBook_RemoveTopBid(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(2*time.Minute))

	bb.SafePush(&Bid{
		BidID:       "bid1",
		Price:       100,
		SubmittedAt: time.Now(),
	})

	bid2 := &Bid{
		BidID:       "bid2",
		Price:       300,
		SubmittedAt: time.Now(),
	}

	bb.SafePush(bid2)

	bb.SafePush(&Bid{
		BidID:       "bid3",
		Price:       200,
		SubmittedAt: time.Now(),
	})

	// Highest bid should initially be bid2.
	top := bb.Top()

	if top == nil {
		t.Fatal("expected top bid, got nil")
	}

	if top.BidID != "bid2" {
		t.Fatalf("expected top bid bid2, got %s", top.BidID)
	}

	// Remove the current highest bid.
	bb.SafeRemove(bid2)

	// bid3 should now become the winner.
	top = bb.Top()

	if top == nil {
		t.Fatal("expected top bid after removal, got nil")
	}

	if top.BidID != "bid3" {
		t.Fatalf("expected bid3 after removing bid2, got %s", top.BidID)
	}

	if top.Price != 200 {
		t.Fatalf("expected top price 200, got %d", top.Price)
	}
}
func TestBidBook_RemoveLastBid(t *testing.T) {
	bb := NewBidBook("item1", time.Now().Add(2*time.Minute))

	bid := &Bid{
		BidID:       "bid1",
		Price:       100,
		SubmittedAt: time.Now(),
	}

	bb.SafePush(bid)

	if bb.Top() == nil {
		t.Fatal("expected bid before removal")
	}

	bb.SafeRemove(bid)

	if top := bb.Top(); top != nil {
		t.Fatalf("expected no top bid after removal, got %s", top.BidID)
	}

	if _, ok := bb.Find("bid1"); ok {
		t.Fatal("expected bid1 to be removed from byID")
	}
}
