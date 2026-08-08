# Persistence Service

## Purpose

Persistence Service is PriceFlow's durability layer. Bid Book Engine keeps the live auction state (the bid heap) entirely in memory for speed — nothing there survives a crash or restart on its own. Persistence Service's only job is to take bid and event data from Bid Book Engine and write it durably to Postgres, so there's a permanent, queryable record independent of what's in RAM.

It is a separate process, communicating with Bid Book Engine only over gRPC — the two services do not share memory, code, or a database connection.

## Architecture

Three layers, same pattern used across the whole project:

```
handler   → gRPC-facing. Converts protobuf messages ↔ internal Go structs. No business logic.
service   → Coordinates multi-step operations (e.g. "save a bid AND its event, together").
repository → Raw SQL only. No coordination, no conversion — just talks to Postgres.
```

Request flow for a write:
```
gRPC call → handler.Server → service.BidService → repository (inside a transaction) → Postgres
```

## Folder structure

```
services/persistence-service/
├── cmd/
│   ├── main.go              # real gRPC server entrypoint
│   └── testclient/main.go   # standalone test client
├── internal/
│   ├── database/postgres.go # pgxpool connection helper
│   ├── model/                # internal Go structs (Bid, Event)
│   ├── repository/           # raw SQL (BidRepository, EventRepository)
│   ├── service/               # transaction coordination (BidService)
│   └── handler/               # gRPC handler (Server)
└── migrations/                # golang-migrate SQL files
```

## Database schema

**bids**
| column | type | notes |
|---|---|---|
| bid_id | text | primary key |
| bidder_id | text | |
| item_id | text | indexed |
| price | bigint | |
| status | text | indexed; lowercase values: active, matched, released, cancelled |
| submitted_at | timestamptz | |
| sequence_no | bigint | |

**events**
| column | type | notes |
|---|---|---|
| event_id | uuid | primary key |
| event_type | varchar(50) | e.g. BID_PLACED, BID_CANCELLED |
| bid_id | text | foreign key → bids(bid_id), indexed |
| payload | jsonb | |
| created_at | timestamp | default now() |

Migrations run via Docker (local golang-migrate install was unreliable on Windows):
```
docker run --rm -v <path-to-migrations>:/migrations --network host migrate/migrate \
  -path=/migrations -database "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable" up
```

## gRPC API (persistence.proto)

### SaveBid
Inserts a new bid row and its corresponding event, in one transaction.

```proto
rpc SaveBid(SaveBidRequest) returns (SaveBidResponse);

message SaveBidRequest {
  common.Bid bid = 1;
  Event event = 2;
}

message SaveBidResponse {
  bool success = 1;
  string error = 2;
}
```

### UpdateBidStatus
Updates an existing bid's status (e.g. to `cancelled`) and records an accompanying event, in one transaction.

```proto
rpc UpdateBidStatus(UpdateBidStatusRequest) returns (UpdateBidStatusResponse);

message UpdateBidStatusRequest {
  string bid_id = 1;
  common.BidStatus status = 2;
  Event event = 3;
}

message UpdateBidStatusResponse {
  bool success = 1;
  string error = 2;
}
```

Both RPCs return `success = false` with an `error` message on failure (e.g. constraint violation) rather than only relying on the gRPC error channel — callers should check both.

## Transactional guarantee

Every write goes through `BidService`, which wraps the repository calls in a single Postgres transaction:

```go
tx, err := s.pool.Begin(ctx)
defer tx.Rollback(ctx)   // no-op if already committed

// ... two repository calls using tx, not the pool directly ...

return tx.Commit(ctx)
```

If either write fails, `Rollback` (fired by the deferred call) undoes both — a bid is never left in the database without its matching event, or vice versa. This was verified directly: a forced foreign-key violation on the event insert was confirmed, via a follow-up query, to leave zero trace of the bid insert as well.

The `Querier` interface (`Exec(ctx, sql, args...)`) lets each repository accept either a `*pgxpool.Pool` (normal calls) or a `pgx.Tx` (transactional calls) without duplicating code.

## Status mapping

Proto's `BidStatus` enum (`BID_STATUS_ACTIVE`, etc.) is mapped to lowercase strings (`"active"`, etc.) before hitting the database, via `protoStatusToString` in the handler — the DB's `status` column stores lowercase text, not the enum's generated `.String()` form.

## How Bid Book Engine calls this service

Bid Book Engine holds a `PersistenceServiceClient` and calls it **asynchronously** (`go s.persistBid(...)` / `go s.persistCancel(...)`) right after accepting a bid or cancellation into its in-memory heap. This keeps the caller's response fast — persistence never blocks the in-memory decision. Each call has a 3-second timeout; failures are logged, not retried (a known, deliberate gap — acceptable for now, flagged for future work alongside proper retry/reconciliation logic).

## Running it

```
go run ./services/persistence-service/cmd
```
Listens on `:50052`. Requires Postgres reachable at the connection string in `main.go` (currently hardcoded for local dev; consider moving to an environment variable before sharing the repo).

Test independently:
```
go run ./services/persistence-service/cmd/testclient
```

## Known gaps / deliberate deferrals

- No retry on persistence failure — an async write that fails is only logged.
- No auth on the gRPC endpoint itself — trust boundary is currently "whatever can reach the port," intended to be handled by Bid Gateway later.
- Connection string is hardcoded, not environment-configured.
