package service

import (
	"sync"
	"fmt"
    "container/heap"
    "testing"
    "time"
)
func TestBidBook_ConcurrentPush(t *testing.T) {
    bb := NewBidBook("item1", time.Now().Add(2*time.Minute))
    var wg sync.WaitGroup

    for i := 0; i < 100; i++ {
        wg.Add(1)
        go func(n int) {
            defer wg.Done()
            heap.Push(bb, &Bid{
                BidID:       fmt.Sprintf("b%d", n),
                Price:       int64(n),
                SubmittedAt: time.Now(),
            })
        }(i)
    }

    wg.Wait()

    if bb.Len() != 100 {
        t.Errorf("expected 100 bids, got %d", bb.Len())
    }
}
func TestReplayBidBook(t *testing.T) {
    events := []BidPlacedEvent{
        {BidID: "b1", BidderID: "u1", ItemID: "item1", Price: 100, SubmittedAt: time.Now(), SequenceNo: 1},
        {BidID: "b2", BidderID: "u2", ItemID: "item1", Price: 300, SubmittedAt: time.Now(), SequenceNo: 2},
        {BidID: "b3", BidderID: "u3", ItemID: "item1", Price: 200, SubmittedAt: time.Now(), SequenceNo: 3},
    }

    bb := ReplayBidBook("item1", events)

    if bb.Len() != 3 {
        t.Fatalf("expected 3 bids after replay, got %d", bb.Len())
    }

    top := heap.Pop(bb).(*Bid)
    if top.Price != 300 {
        t.Errorf("expected top bid price 300 after replay, got %d", top.Price)
    }

    if bb.seqCounter != 3 {
        t.Errorf("expected seqCounter caught up to 3, got %d", bb.seqCounter)
    }
}