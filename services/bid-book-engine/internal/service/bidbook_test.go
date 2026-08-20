package service

import (
	"sync"
	"fmt"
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