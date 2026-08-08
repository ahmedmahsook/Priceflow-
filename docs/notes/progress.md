# PriceFlow — Overview Log

High-level, cross-cutting notes only. Per-service detail lives in `services/`.

---

## Build order (locked)
1. Project setup ✓
2. gRPC toolchain ✓
3. common.proto ✓
4. Bid Book Engine — see `services/bid-book-engine.md` ✓
5. Concurrency safety — see `services/bid-book-engine.md` ✓
6. bidbook.proto + gRPC wiring ← **next**
7. Persistence Service
8. Matching Service
9. Bid Gateway
10. Kafka
11. Notification Service
12. Redis
13. WebSocket / Real-Time Feed
14. Frontend (React + TS + Tailwind, 9 pages) — slots in here, after Gateway + WS exist
15. Docker Compose
16. Kubernetes (optional/last)

Replay Engine Part A (standalone logic) is done — see `services/replay-engine.md`.
Part B (live capture + persistence) waits on step 6+8.

## Project-wide decisions
See `decisions.md` for the "why" behind each — full list, not duplicated here:
- Fixed-duration auctions + soft-close (30s default, anti-sniping)
- SequenceNo as 3rd tiebreak
- HashMap alongside heap
- Mutex on all 5 heap methods
- Event-sourced Replay Engine (reversed an earlier "skip it" decision)
- Fiber instead of Gin
- Full 9-page frontend (reviewer requirement, not a single demo page)

## SDD version history
- v2.0 — formalized HashMap, SequenceNo tiebreak, Replay Engine, soft-close mechanics,
  graceful shutdown, Auction Simulator + benchmarking suite
- v2.1 — added Section 7 Frontend App (9 pages, 8 features), formalized DB schema
  (users, items, bids, matches, events, audit_log)

## Currently doing
Step 6 — bidbook.proto + gRPC wiring. This is where the real server + handler get
built, and where `heap.Push`/`Pop` finally get called from a live request instead of
just from tests.
