package service

import (
	"container/heap"
	"sync"
	"sync/atomic"
	"time"
)

type BidStatus int

const (
	BidStatusUnspecified BidStatus = iota
	BidStatusActive
	BidStatusMatched
	BidStatusReleased
	BidStatusCancelled
)

type AuctionStatus int

const (
	AuctionStatusUnspecified AuctionStatus = iota
	AuctionStatusOpen
	AuctionStatusClosing
	AuctionStatusClosed
	AuctionStatusMatched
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
	ItemID          string
	bids            []*Bid
	byID            map[string]*Bid
	seqCounter      int64
	mu              sync.Mutex
	CloseAt         time.Time
	ExtensionWindow time.Duration
	Status          AuctionStatus
}

func NewBidBook(itemID string, closeAt time.Time) *BidBook {
	return &BidBook{
		ItemID:          itemID,
		byID:            make(map[string]*Bid),
		CloseAt:         closeAt,
		ExtensionWindow: 30 * time.Second,
		Status:          AuctionStatusOpen,
	}
}

func (b *BidBook) Len() int {
	return len(b.bids)
}

func (b *BidBook) SafeLen() int {
	b.mu.Lock()
	defer b.mu.Unlock()
	return len(b.bids)
}

func (b *BidBook) Less(i, j int) bool {
	if b.bids[i].Price != b.bids[j].Price {
		return b.bids[i].Price > b.bids[j].Price
	}
	if !b.bids[i].SubmittedAt.Equal(b.bids[j].SubmittedAt) {
		return b.bids[i].SubmittedAt.Before(b.bids[j].SubmittedAt)
	}
	return b.bids[i].SequenceNo < b.bids[j].SequenceNo
}

func (b *BidBook) Swap(i, j int) {
	b.bids[i], b.bids[j] = b.bids[j], b.bids[i]
	b.bids[i].index = i
	b.bids[j].index = j
}

func (b *BidBook) Push(x any) {
	bid := x.(*Bid)
	if bid.SequenceNo == 0 {
		bid.SequenceNo = atomic.AddInt64(&b.seqCounter, 1)
	}
	bid.index = len(b.bids)
	b.bids = append(b.bids, bid)
	b.byID[bid.BidID] = bid
}

func (b *BidBook) Pop() any {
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

func (b *BidBook) SafePush(bid *Bid) {
	b.mu.Lock()
	defer b.mu.Unlock()
	heap.Push(b, bid)
}

func (b *BidBook) SafeRemove(bid *Bid) {
	b.mu.Lock()
	defer b.mu.Unlock()
	heap.Remove(b, bid.index)
}

func (b *BidBook) SafeGetStatus() AuctionStatus {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.Status
}

func (b *BidBook) SafeSetStatus(s AuctionStatus) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.Status = s
}
func (b *BidBook) SafeOpen(closeAt time.Time) {
	b.mu.Lock()
	defer b.mu.Unlock()

	b.CloseAt = closeAt
	b.Status = AuctionStatusOpen
}
func (b *BidBook) SafeClose(expectedCloseAt time.Time) (closed bool, alreadyClosed bool, reason string) {
	b.mu.Lock()
	defer b.mu.Unlock()

	if b.Status == AuctionStatusClosed || b.Status == AuctionStatusMatched {
		return false, true, "auction already closed"
	}

	diff := expectedCloseAt.Sub(b.CloseAt)
	if diff < 0 {
		diff = -diff
	}
	if diff > time.Millisecond {
		return false, false, "close time mismatch — auction may have been extended since last check"
	}

	if time.Now().Before(b.CloseAt) {
		return false, false, "close time not yet reached"
	}

	b.Status = AuctionStatusClosed
	return true, false, ""
}
func (b *BidBook) MaybeExtendClose(bidTime time.Time) (bool, time.Time) {
	b.mu.Lock()
	defer b.mu.Unlock()

	remaining := b.CloseAt.Sub(bidTime)

	if remaining > 0 && remaining < b.ExtensionWindow {
		b.CloseAt = bidTime.Add(b.ExtensionWindow)
		return true, b.CloseAt
	}

	return false, b.CloseAt
}
func (b *BidBook) AllBids() []*Bid {
	b.mu.Lock()
	defer b.mu.Unlock()
	out := make([]*Bid, len(b.bids))
	copy(out, b.bids)
	return out
}
