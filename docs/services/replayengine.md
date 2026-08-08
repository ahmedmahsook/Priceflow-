# Service: Replay Engine

Location: `services/bid-book-engine/internal/service/events.go`
Status: **Part A done (standalone logic). Part B blocked on real server.**

---

## What it does
Event-sourced crash recovery. Every domain event (`BidPlaced`, `BidCancelled`,
`BidMatched`, `AuctionClosed`) gets persisted as it happens. On restart or crash,
Replay Engine reads the saved events in order and re-applies them to rebuild the
Bid Book Engine's heap + map exactly as they stood before — since ordering is fully
deterministic (price → timestamp → sequence), replaying the same events always
produces the same result.

Split into two parts:
- **Part A** — the replay logic itself: event shape + rebuild function. Fully
  standalone, testable with fake data, no server needed. **Done.**
- **Part B** — actually capturing real events live as bids come in, and persisting
  them durably (Postgres). Needs the real gRPC server (step 8+). **Not started.**

## Build history — Part A

- Created `events.go`, defined `BidPlacedEvent` struct (mirrors `Bid`, minus
  `Status` — status is derived from what happens to the bid later, not needed to
  replay the placement itself)
- Wrote `ReplayBidBook(itemID, events)` — takes a list of past events, rebuilds a
  `BidBook` from scratch by replaying each one through `heap.Push`

### Bug found + fixed: SequenceNo overwritten on replay
`Push` always assigned a *new* `SequenceNo` via the atomic counter — including for
replayed bids. This would scramble the original tie-order after a crash (a bid that
originally had ticket #5 might come back with a different number). Fix: `Push` only
assigns a new `SequenceNo` if the bid doesn't already have one:
```go
if bid.SequenceNo == 0 {
    bid.SequenceNo = atomic.AddInt64(&b.seqCounter, 1)
}
```
`ReplayBidBook` now passes the original `SequenceNo` from each event.

### Bug found + fixed: seqCounter not caught up after replay
After replay, `seqCounter` stayed at 0 (fresh `BidBook`) even though replayed bids
carried old ticket numbers up to, say, 50. The next real new bid after restart would
start handing out #1 again — colliding with the old #1 from before the crash. Fix:
after the replay loop, `ReplayBidBook` sets `bb.seqCounter` to the highest
`SequenceNo` seen, so new bids continue counting up from there.

### Test — passing
Feed 3 fake `BidPlacedEvent`s in, confirm: rebuilt `BidBook` has right count, right
top bid (by price), and `seqCounter` correctly caught up to the highest replayed
value.

## Open items (Part B, waiting on real server)
- [ ] Define `BidCancelledEvent`, `BidMatchedEvent`, `AuctionClosedEvent` (only
      `BidPlaced` exists so far)
- [ ] Actually capture events live inside the gRPC handler as real bids arrive
- [ ] Persist events durably to Postgres `events` table (per SDD schema:
      `id, item_id, bid_id, event_type, payload, created_at`)
- [ ] On server startup, read event log from Postgres, feed into `ReplayBidBook`
