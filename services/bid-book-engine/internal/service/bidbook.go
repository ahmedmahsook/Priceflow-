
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

// advanceSequenceCounter ensures seqCounter is at least sequenceNo.
// It never decreases the counter.
func (b *BidBook) advanceSequenceCounter(sequenceNo int64) {
	for {
		current := atomic.LoadInt64(&b.seqCounter)

		if current >= sequenceNo {
			return
		}

		if atomic.CompareAndSwapInt64(
			&b.seqCounter,
			current,
			sequenceNo,
		) {
			return
		}
	}
}

// Heap interface methods.
// These methods must only be called while holding b.mu.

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

	// Store an independent copy to prevent external mutation.
	storedBid := cloneBid(bid)

	if storedBid.SequenceNo == 0 {
		storedBid.SequenceNo = atomic.AddInt64(&b.seqCounter, 1)
	} else {
		// Important for replay: restore the counter to at least
		// the highest sequence number already present.
		b.advanceSequenceCounter(storedBid.SequenceNo)
	}

	storedBid.index = len(b.bids)
	b.bids = append(b.bids, storedBid)
	b.byID[storedBid.BidID] = storedBid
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

	return cloneBid(b.bids[0])
}

func (b *BidBook) Find(bidID string) (*Bid, bool) {
	b.mu.Lock()
	defer b.mu.Unlock()

	bid, ok := b.byID[bidID]
	if !ok {
		return nil, false
	}

	return cloneBid(bid), true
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
	if bid == nil {
		return
	}

	b.mu.Lock()
	defer b.mu.Unlock()

	if bid.BidID == "" {
		return
	}

	if _, exists := b.byID[bid.BidID]; exists {
		return
	}

	if bid.SequenceNo == 0 {
		bid.SequenceNo = atomic.AddInt64(&b.seqCounter, 1)
	}

	heap.Push(b, bid)
}


func (b *BidBook) SafeRemove(bid *Bid) {
	b.mu.Lock()
	defer b.mu.Unlock()

	if bid == nil {
		return
	}

	current, exists := b.byID[bid.BidID]
	if !exists {
		return
	}

	heap.Remove(b, current.index)
}

// TryPlaceBid performs the complete in-memory bidding operation
// under one mutex lock.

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

	// Never mutate the caller's original bid.
	newBid := cloneBid(bid)
	newBid.SubmittedAt = now
	newBid.Status = BidStatusActive

	if currentTop != nil {
		currentTop.Status = BidStatusReleased
		result.OutbidBid = cloneBid(currentTop)
	}

	heap.Push(b, newBid)

	remaining := b.CloseAt.Sub(now)

	if remaining > 0 && remaining < b.ExtensionWindow {
		b.CloseAt = now.Add(b.ExtensionWindow)
		result.Extended = true
	}

	result.Accepted = true
	result.YourBid = cloneBid(b.byID[newBid.BidID])
	result.CurrentHighestPrice = newBid.Price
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
