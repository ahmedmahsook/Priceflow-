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

type PlaceBidResult struct {
	Accepted            bool
	YourBid             *Bid
	OutbidBid           *Bid
	CurrentHighestPrice int64
	ClosesAt            time.Time
	Extended            bool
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

func cloneBid(bid *Bid) *Bid {
	if bid == nil {
		return nil
	}

	copied := *bid
	return &copied
}

// Heap interface methods.
// These methods must be called while holding b.mu,
// either directly or through the safe wrapper methods.

func (b *BidBook) Len() int {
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

// Thread-safe read operations.

func (b *BidBook) SafeLen() int {
	b.mu.Lock()
	defer b.mu.Unlock()

	return len(b.bids)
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

func (b *BidBook) AllBids() []*Bid {
	b.mu.Lock()
	defer b.mu.Unlock()

	out := make([]*Bid, len(b.bids))

	for i, bid := range b.bids {
		out[i] = cloneBid(bid)
	}

	return out
}

// Thread-safe heap operations.

func (b *BidBook) SafePush(bid *Bid) {
	b.mu.Lock()
	defer b.mu.Unlock()

	heap.Push(b, bid)
}

func (b *BidBook) SafeRemove(bid *Bid) {
	b.mu.Lock()
	defer b.mu.Unlock()

	if bid == nil {
		return
	}

	current, exists := b.byID[bid.BidID]
	if !exists || current != bid {
		return
	}

	heap.Remove(b, bid.index)
}

// TryPlaceBid performs the complete in-memory bidding operation
// under one mutex lock.
//
// Validation, highest-bid comparison, previous bid status update,
// heap insertion and auction extension are one atomic state transition.

func (b *BidBook) TryPlaceBid(bid *Bid, now time.Time) PlaceBidResult {
	b.mu.Lock()
	defer b.mu.Unlock()

	result := PlaceBidResult{
		ClosesAt: b.CloseAt,
	}

	if bid == nil || bid.Price <= 0 || bid.BidID == "" {
		return result
	}

	if b.Status != AuctionStatusOpen || !now.Before(b.CloseAt) {
		return result
	}

	if _, exists := b.byID[bid.BidID]; exists {
		return result
	}

	var currentTop *Bid

	if len(b.bids) > 0 {
		currentTop = b.bids[0]
		result.CurrentHighestPrice = currentTop.Price
	}

	if currentTop != nil && bid.Price <= currentTop.Price {
		return result
	}

	bid.SubmittedAt = now
	bid.Status = BidStatusActive

	if currentTop != nil {
		currentTop.Status = BidStatusReleased
		result.OutbidBid = cloneBid(currentTop)
	}

	heap.Push(b, bid)

	remaining := b.CloseAt.Sub(now)

	if remaining > 0 && remaining < b.ExtensionWindow {
		b.CloseAt = now.Add(b.ExtensionWindow)
		result.Extended = true
	}

	result.Accepted = true
	result.YourBid = cloneBid(bid)
	result.CurrentHighestPrice = bid.Price
	result.ClosesAt = b.CloseAt

	return result
}

// Auction lifecycle operations.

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

func (b *BidBook) SafeClose(expectedCloseAt time.Time) (
	closed bool,
	alreadyClosed bool,
	reason string,
) {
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
