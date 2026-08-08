package service

import (
	"time"
	"container/heap"
)

type BidPlacedEvent struct {
    BidID       string
    BidderID    string
    ItemID      string
    Price       int64
    SubmittedAt time.Time
    SequenceNo  int64
}
func ReplayBidBook(itemID string, events []BidPlacedEvent) *BidBook {
    bb := NewBidBook(itemID, time.Now().Add(2*time.Minute))

    var maxSeq int64
    for _, ev := range events {
        heap.Push(bb, &Bid{
            BidID:       ev.BidID,
            BidderID:    ev.BidderID,
            ItemID:      ev.ItemID,
            Price:       ev.Price,
            SubmittedAt: ev.SubmittedAt,
            Status:      BidStatusActive,
            SequenceNo:  ev.SequenceNo,
        })
        if ev.SequenceNo > maxSeq {
            maxSeq = ev.SequenceNo
        }
    }

    bb.seqCounter = maxSeq
    return bb
}