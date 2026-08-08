package service

import (
    "sync"
    "sync/atomic"
    "time"
    "container/heap"
)

type BidStatus int

const (
	BidStatusUnspecified BidStatus = iota
    BidStatusActive
    BidStatusMatched
    BidStatusReleased
    BidStatusCancelled
)

type Bid struct {
    BidID       string
    BidderID    string
    ItemID      string
    Price       int64
    SubmittedAt time.Time
    Status      BidStatus
    SequenceNo  int64
    index       int
}

type BidBook struct {
	ItemID         string
	bids           []*Bid
	byID           map[string]*Bid
	seqCounter     int64
	mu             sync.Mutex
	CloseAt        time.Time
	ExtensionWindow time.Duration
}

func NewBidBook(itemID string, closeAt time.Time) *BidBook {
	return &BidBook{
		ItemID:          itemID,
		byID:            make(map[string]*Bid),
		CloseAt:         closeAt,
		ExtensionWindow: 30 * time.Second,
	}
}
func (b *BidBook) Len() int {
    b.mu.Lock()
    defer b.mu.Unlock()
    return len(b.bids)
}

func (b *BidBook) Less(i, j int) bool {
    b.mu.Lock()
    defer b.mu.Unlock()
    if b.bids[i].Price != b.bids[j].Price {
        return b.bids[i].Price > b.bids[j].Price
    }
    if !b.bids[i].SubmittedAt.Equal(b.bids[j].SubmittedAt) {
        return b.bids[i].SubmittedAt.Before(b.bids[j].SubmittedAt)
    }
    return b.bids[i].SequenceNo < b.bids[j].SequenceNo
}

func (b *BidBook) Swap(i, j int) {
    b.mu.Lock()
    defer b.mu.Unlock()
    b.bids[i], b.bids[j] = b.bids[j], b.bids[i]
    b.bids[i].index = i
    b.bids[j].index = j
}


func (b *BidBook) Push(x any) {
    b.mu.Lock()
    defer b.mu.Unlock()

    bid := x.(*Bid)
    if bid.SequenceNo == 0 {
        bid.SequenceNo = atomic.AddInt64(&b.seqCounter, 1)
    }
    bid.index = len(b.bids)
    b.bids = append(b.bids, bid)
    b.byID[bid.BidID] = bid
}

func (b *BidBook) Pop() any {
    b.mu.Lock()
    defer b.mu.Unlock()

    old := b.bids
    n := len(old)
    item := old[n-1]
    item.index = -1
    b.bids = old[:n-1]
    delete(b.byID, item.BidID)
    return item
}
func (b *BidBook) Top() *Bid {
    b.mu.Lock()
    defer b.mu.Unlock()
    if len(b.bids) == 0 {
        return nil
    }
    return b.bids[0]
}
func (b *BidBook) Find(bidID string) (*Bid, bool) {
    b.mu.Lock()
    defer b.mu.Unlock()
    bid, ok := b.byID[bidID]
    return bid, ok
}

func (b *BidBook) Remove(bid *Bid) {
    heap.Remove(b, bid.index)
}
func (b *BidBook) MaybeExtendClose(bidTime time.Time) {
	b.mu.Lock()
	defer b.mu.Unlock()

	remaining := b.CloseAt.Sub(bidTime)
	if remaining > 0 && remaining < b.ExtensionWindow {
		b.CloseAt = bidTime.Add(b.ExtensionWindow)
	}
}