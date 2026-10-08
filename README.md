# PriceFlow

**A real-time auction marketplace in Go, built as microservices: in-memory bid engine, wallet holds, escrow settlement, and crash recovery.**

Go · gRPC · Fiber · PostgreSQL (pgx) · WebSockets · Docker · Kubernetes · React

<!-- TODO: add a 20-30s GIF of two browser tabs bidding live. This is the single best thing you can put here. -->

---

## Why this is not a CRUD app

Bidding is the hard path: many users bid on the same item at the same moment, money must never be double-spent, and the system must survive a crash mid-auction.

- **Hot path vs durable path.** Bids are ranked in an in-memory max-heap (Bid Book Engine). Every bid is persisted separately (Persistence Service). The heap can be rebuilt from the database after a crash.
- **Money is a ledger, not a number.** The Wallet keeps available and held balances in integer paise, with an immutable transaction log. Funds are held at bid time, so an unbacked bid can never win.
- **Escrow between buyer and seller.** The winner's money sits in escrow until delivery and a protection period pass. Disputes are resolved by an admin. The platform takes a 2% fee.
- **Real-time.** WebSockets push new top bids, cancellations, outbid alerts and auction-extension events.

---

## Architecture

```mermaid
flowchart TD
    FE[React Frontend<br/>User + Admin UI] -->|REST + WebSocket| GW[Bid Gateway<br/>Go + Fiber, JWT + RBAC]

    GW -->|gRPC| AUTH[Auth Service]
    GW -->|gRPC| BB[Bid Book Engine<br/>max-heap + mutex]
    GW -->|gRPC| PS[Persistence Service]
    GW -->|gRPC| WAL[Wallet Service]
    GW -->|gRPC| ESC[Escrow Service]
    GW -->|gRPC| PAY[Payment Service<br/>Razorpay]

    BB -->|Hold funds| WAL
    BB -->|persist bids, recover state| PS
    MATCH[Matching Service<br/>closes auctions, picks winner] -->|gRPC| BB
    MATCH -->|save match| PS
    ESC -->|release / payout| WAL
    PAY -->|deposit on verified payment| WAL

    AUTH --> DB1[(Auth DB)]
    PS --> DB2[(Persistence DB)]
    WAL --> DB3[(Wallet DB)]
    PAY --> DB4[(Payment DB)]

    NOTIF[Notification Service]
    %% TODO(VERIFY): draw the real edge(s) into Notification Service, plus Order service and Escrow's DB, exactly as the code does.
```

### Services

| Service | Responsibility |
|---|---|
| Bid Gateway | Only public HTTP/WebSocket entry point. JWT in HttpOnly cookies, RBAC, request routing. |
| Auth | Signup, login, refresh-token rotation, users. |
| Bid Book Engine | In-memory max-heap per auction. Validates bids, holds wallet funds, soft-close extension. |
| Persistence | Bids, events, auctions, matches in PostgreSQL. Source of truth for recovery. |
| Matching | Ticker that opens and closes auctions and records the winner. |
| Wallet | Ledger, available/held balances, deposits, holds, releases, seller payouts, platform fee. |
| Escrow | Holds winner's funds through delivery and protection period, settlement worker, refunds. |
| Payment | Razorpay integration with HMAC-SHA256 signature verification. |
| Notification | <!-- TODO(VERIFY): one line on what it actually does in the code --> |
| Order | <!-- TODO(VERIFY): one line, or delete this row if it is not a separate service --> |

Services communicate over gRPC. Each service owns its own database where applicable, so there are no cross-database foreign keys. Integrity across services is enforced in application logic.

---

## Key engineering problems solved

**1. Bid ordering under concurrency.** Ties are broken by price, then time, then sequence number. A self-written concurrency test exposed a real heap-locking race and deadlock, which I fixed.

**2. Crash recovery.** If the Bid Book Engine restarts, in-memory state is gone. It rebuilds each auction's heap from persisted bids, preserving original sequence numbers. Verified end to end: kill the process, restart, confirm top bid, cancelled bids stay absent, new bids continue the sequence, auction still matches and persists.

**3. Timestamp precision bug.** Go uses nanosecond timestamps; PostgreSQL TIMESTAMPTZ truncates to microseconds. This caused false "close time mismatch" errors. Fixed with a tolerance check instead of exact equality.

**4. Safe real-time delivery.** A raw WebSocket connection is not safe for concurrent writes. Each connection has its own write mutex, and broadcast copies the connection list under a read lock then writes after releasing it, so one slow client cannot block the others.

**5. Auth design.** Refresh tokens are opaque, stored hashed, revocable, and rotated atomically in a single transaction. JWT keyfunc checks the signing method explicitly to block algorithm-confusion attacks.

**6. Money correctness.** Integer paise only, no floats. Wallet operations are idempotent via unique reference and type. Refunds call Wallet release first and flip escrow status only if it succeeds.
<!-- TODO(VERIFY): add one line on concurrent-hold safety (row-level locking) ONLY if the code actually uses SELECT ... FOR UPDATE. Otherwise leave this out. -->

---

## Auction lifecycle

`SCHEDULED → OPEN → CLOSED → MATCHED`, and `CANCELLED` is reachable only from SCHEDULED or OPEN.

Anti-sniping: a bid in the final 30 seconds extends the auction.

## Payment and escrow flow

1. Buyer funds wallet through Razorpay (signature verified server side).
2. Bid placed → amount held in wallet. Outbid → previous hold released.
3. Auction closes → winner's funds move into escrow.
4. Seller ships → delivery confirmed → protection period starts.
5. Settlement worker pays the seller 98% and the platform 2%.
6. Dispute raised → funds stay in escrow until an admin resolves: refund to buyer or settle to seller.

Escrow statuses: `HELD, SHIPPED, DISPUTED, SETTLEMENT_PENDING, SETTLED, REFUND_PENDING, REFUNDED`.

---

## API

66 HTTP endpoints through the gateway, grouped as: `/auth`, `/auctions`, `/auctions/:id/bids`, `/matches`, `/admin`, plus order, escrow, dispute and wallet routes.
<!-- TODO: link your Postman collection or Swagger file here, and list 8-10 key endpoints in a table. -->

## Deployment

- Multi-stage Docker builds, Docker Compose for local development.
- Kubernetes: Deployments, Services, ConfigMaps, Secrets, liveness/readiness probes, PostgreSQL with a persistent volume.
- Verified: pod restart recovery, replica scaling, full path from frontend through gateway to services and database, WebSockets across the cluster.
- pprof profiling enabled.

## Run locally

```bash
# TODO(VERIFY): replace with the exact commands that work from a fresh clone
git clone https://github.com/ahmedmahsook/priceflow
cd priceflow
cp .env.example .env
docker compose up --build
```

Frontend: `http://localhost:<port>` · Gateway: `http://localhost:8080`

## Tech stack

Go, gRPC, Protocol Buffers, Fiber, PostgreSQL, pgx (raw SQL, no ORM), golang-migrate, WebSockets, JWT (HS256), bcrypt, Razorpay, Docker, Kubernetes, React, Tailwind, Vite.

## Roadmap

Planned, not built: message broker for async domain events, metrics and dashboards, outbox pattern for event reliability.

## Author

Ahmed · [LinkedIn](https://linkedin.com/in/ahmed-mahsook) · [GitHub](https://github.com/ahmedmahsook)
