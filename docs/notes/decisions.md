# PriceFlow — Decisions Log

Why things are the way they are. Written so future-you (or an interviewer) can ask
"why did you do X" and there's a real answer, not "I don't remember."

---

## Fixed-duration auctions, not continuous/RTB mode
Chosen for buildability inside a 1.5–2 month solo timeline. Continuous (RTB-style)
matching resolves on every single bid with no fixed close — more moving parts, harder
to reason about correctness. Fixed-duration + soft-close gives a clear, testable
lifecycle (submit → book → close → match → award) while still requiring the same core
concurrent-data-structure engineering.

## Soft-close / anti-sniping, baked in from the start
Without it, a bidder could win unfairly by bidding in the final instant, leaving no
chance for others to respond. Any valid bid arriving within a configurable window
before close (default 30s) pushes the close time back by that same window. This can
repeat indefinitely while genuine bidding continues — auction only resolves once
bidding activity has actually stopped. Chosen as a "from day 1" feature, not bolted on
later, because it affects the core close-time state model.

## SequenceNo as a third tiebreaker (price → timestamp → sequence)
Price and timestamp alone aren't enough: two bids can share the exact same price AND
the exact same timestamp under real concurrent load (same nanosecond, clock
resolution limits, multiple goroutines). Without a third, always-unique tiebreaker,
`Less` has no way to decide — order becomes non-deterministic, which is unacceptable
for a fair auction. `SequenceNo` is a strictly increasing counter assigned atomically
per bid, guaranteeing there's always exactly one correct answer.

## HashMap (byID) alongside the heap
The heap (`bids` slice) is great for "who's currently winning" (O(log n) insert,
O(1) peek) but terrible for "find this specific bid by ID" (would require an O(n)
scan). Real use case: a bidder cancels their bid — server needs to find and remove
that exact bid fast, without scanning every active bid. `byID` gives O(1) lookup.
Both structures point at the same `*Bid` objects — not duplicated data, just two
indexes into it. Kept in sync manually inside `Push` (add to both) and `Pop`
(remove from both).

## Mutex on all 5 heap interface methods, not just Push/Pop
Go's `container/heap` package calls `Len`, `Less`, `Swap`, `Push`, `Pop` together, in
sequence, as part of any single heap operation (e.g. one `heap.Push()` call from
outside triggers internal `Less`/`Swap` calls too, to re-sort). Locking only `Push`
and `Pop` leaves a window where `Less`/`Swap` run unprotected mid-reorder — still a
race condition, just through a different door. All 5 needed the same lock.

## Event-sourced Replay Engine (reversed an earlier decision to skip it)
Originally planned to skip Replay Engine for time reasons. Reversed after SDD v2
formalized it — an in-memory-only Bid Book means a server crash loses all active bids
for that item with zero recovery. Event sourcing (log every `BidPlaced`, etc., replay
on restart) gives deterministic crash recovery: replaying the same event stream always
produces the same rebuilt state, no manual reconciliation needed.

## Fiber instead of Gin
[Ahmed to fill in specific reasoning if wanted for interviews — e.g. performance
comparisons, familiarity, or ecosystem fit]

## Full frontend (9 pages), not a single demo page
Originally planned a single auction page (just enough to show live bidding working).
Reviewer required a real frontend. Expanded scope per SDD v2.1: Login, Register, Home
(auction list), Auction Details, Create Auction, Edit Auction, My Auctions, My Bids,
Profile. Frontend is deliberately thin — no auction rules (ordering, soft-close,
award, eligibility) are ever decided client-side, it only renders state given by the
backend. REST for anything durable (auth, create/edit, place bid, history); WebSocket
only for the live highest-bid/countdown/winner stream — frontend never treats the
WebSocket connection as its source of truth, and re-fetches via REST on reconnect.

## Folder structure: cmd/ + internal/ per service, single root go.mod
Each service gets its own `cmd/` (entrypoint) and `internal/` (private implementation)
directories, but all services share one root `go.mod` and one root `proto/gen/` for
generated protobuf code — avoids per-service dependency drift and duplicate generated
code while still keeping service boundaries clear in the folder layout.
