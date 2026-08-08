# Service: Bid Book Engine

Location: `services/bid-book-engine/`
Status: **FULLY DONE.** Core structure, concurrency, tests, gRPC wiring, CancelBid,
graceful shutdown — all built and tested live. Next stage: Persistence Service.

---

## What it does
Per-item in-memory data structure holding all active bids for one auction. Two jobs:
1. **Ranking** — max heap (`bids` slice), always knows current highest bid, O(log n) insert/remove
2. **Lookup** — hashmap (`byID`), find a specific bid by ID fast (e.g. for cancellation), O(1)

Exposed over gRPC (port 50051) — real server, real handlers, tested with a live
client, not just in-process tests anymore.

## Build history

### Core structure
- `Bid` struct + `BidStatus` enum
- `BidBook` struct implementing Go's `container/heap` interface: `Len`, `Less`,
  `Swap`, `Push`, `Pop`

### HashMap + tiebreak (per SDD v2)
- Added `SequenceNo int64` to `Bid` — third tiebreaker after price and timestamp,
  needed because two bids can share the exact same price AND timestamp under real
  concurrent load
- Added `byID map[string]*Bid` to `BidBook`
- Added `NewBidBook()` constructor — Go maps must be `make()`'d before use or writes
  panic (slices don't have this problem, they work fine empty)
- `Less` now checks price → timestamp → `SequenceNo`, in that order
- Wired `byID` into `Push` (add) and `Pop` (remove) — kept in sync with `bids` slice
- Added atomic `seqCounter int64` — auto-assigns `SequenceNo` on every push,
  thread-safe under concurrent calls (`sync/atomic`)

### Concurrency safety
- Added `sync.Mutex` (`mu`) field
- Locked `Push`/`Pop` first, then realized `Len`/`Less`/`Swap` needed it too —
  Go's heap package calls all 5 methods together during any single heap operation,
  so leaving any of them unlocked is still a race window
- All 5 methods now `Lock()` / `defer Unlock()`

### Tests (`bidbook_test.go`) — 5 passing
1. Orders correctly by price (highest first)
2. Tiebreak by submission time when price ties
3. Tiebreak by `SequenceNo` when price AND time both tie
4. `byID` lookup — found after push, gone after pop
5. Concurrent push — 100 goroutines, final count correct

**Known gap:** `-race` flag blocked on Windows (needs cgo + C compiler, not
installed). Logic is tested and correct; formal race-detector proof deferred until
running in Docker (Linux container, no cgo/Windows issue).

### bidbook.proto + gRPC wiring
- Wrote `bidbook.proto`: `PlaceBid` RPC, `PlaceBidRequest`/`PlaceBidResponse` messages
- Generated `bidbook.pb.go` (data shapes) + `bidbook_grpc.pb.go` (networking
  machinery — server interface + client code) via `make proto`
- Added `Top()` method to `BidBook` — safe way to peek at current highest bid from
  outside the package (since `bids` slice is private)
- Created `internal/server/handler.go`: `Server` struct (holds `*BidBook`,
  embeds `UnimplementedBidBookEngineServer` as a safety net for future proto
  methods), `bidToProto` converter (internal `Bid` → proto `Bid`), `PlaceBid`
  handler (converts request, calls `heap.Push`, checks if now top, builds response)
- Created `cmd/main.go`: opens a real gRPC server on `:50051`, registers the
  handler, serves forever
- Added `google.golang.org/grpc` dependency
- Built a throwaway test client (`cmd/testclient/main.go`) — confirmed full pipeline
  working end-to-end over a real network call: `Accepted: true, IsTopBid: true,
  CurrentHighestPrice: 150`

### CancelBid
- Added `index int` field to `Bid` — tracks its current position in the heap slice
  (needed because `heap.Remove` requires a position, not just the bid itself; `byID`
  only gives the bid, not where it currently sits)
- Updated `Swap` to keep `index` current on both bids every time they swap
- Updated `Push`/`Pop` to set/clear `index` when adding/removing
- Added `Find(bidID)` and `Remove(bid)` methods to `BidBook` — `Find` safely looks up
  a bid via `byID`, `Remove` calls `heap.Remove(b, bid.index)` to pull a bid out of
  any position, not just the top
- Added `CancelBid` RPC to `bidbook.proto`, regenerated, added handler in
  `handler.go`

**Bug found + fixed — self-deadlock:** `Remove()` originally locked the mutex, then
called `heap.Remove`, which internally triggers `Less`/`Swap`/`Pop` — each of which
also tries to lock the same mutex. Since Go's `sync.Mutex` isn't reentrant (a
goroutine can't lock a mutex it's already holding), this froze forever. Fixed by
removing the outer lock from `Remove()` — the individual heap methods already lock
themselves correctly.

Tested end-to-end via client: placed a bid, cancelled it, confirmed `Cancelled: true`.

### Graceful shutdown
- Wrapped `grpcServer.Serve(lis)` in a goroutine so `main` is free to wait on a stop
  signal at the same time
- Added `signal.Notify` listening for `os.Interrupt`/`syscall.SIGTERM`
- On signal: calls `grpcServer.GracefulStop()` — stops accepting new requests,
  finishes any in-flight ones, then exits cleanly
- Tested with Ctrl+C — confirmed clean "Shutdown signal received" / "Server stopped
  cleanly" messages instead of an instant, silent kill

## Open items
- [ ] Verify with `-race` once on Docker/Linux
- [ ] `BidCancelledEvent`/`BidMatchedEvent`/`AuctionClosedEvent` not yet defined
      (only `BidPlaced` event exists — see `replay-engine.md`)
- [ ] Live event capture + persistence (Replay Engine Part B) — waits on
      Persistence Service (step 7)
