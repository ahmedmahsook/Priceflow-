# Persistence Service — Gotchas

Real issues encountered while building this service, and how each was diagnosed and fixed.

---

### 1. Schema assumed vs. actual

**Problem:** Migration failed with `column "id" referenced in foreign key constraint does not exist`.

**Cause:** The `Bid` model and `SaveBid` query were written against an assumed schema that didn't match the real `bids` table — primary key is `bid_id` (text, not `id`/uuid), `price` is `bigint`, the timestamp column is `submitted_at`, all IDs are text.

**Fix:** Ran `\d bids` to confirm the actual schema, then corrected the model, the insert query, and the `events` migration's foreign key accordingly.

---

### 2. Dirty migration state

**Problem:** `Dirty database version 2. Fix and force version.`

**Cause:** An earlier failed migration left `golang-migrate`'s bookkeeping table marked dirty.

**Fix:** `migrate ... force 1` to reset the tracked version without touching data, then re-ran `up`.

---

### 3. Incomplete import paths

**Problem:** `package X is not in std` / `no required module provides package`.

**Cause:** Internal imports omitted the full path — the module is `github.com/ahmedmahsook/priceflow`, and these packages live under `services/persistence-service/internal/...`, so the complete path is required, not just the trailing package name.

**Fix:** Corrected the import paths across `main.go`, `bid_service.go`, both repositories, and the handler.

---

### 4. Constructor signatures not updated after a type refactor

**Problem:** Compile error passing a `pgx.Tx` into repository constructors.

**Cause:** Struct fields were changed from `*pgxpool.Pool` to a shared `Querier` interface, but the constructors' parameter types were left unchanged.

**Fix:** Updated both constructors to accept `Querier`.

---

### 5. UUID-typed columns reject plain strings

**Problem:** `invalid input syntax for type uuid: "test-event-001"`.

**Cause:** `events.event_id` is `uuid`; test data used a non-UUID string.

**Fix:** Used valid UUID values in tests, and `uuid.NewString()` in real code.

---

### 6. Enum string form didn't match stored convention

**Problem:** No error, but a latent correctness bug — proto's generated `BidStatus.String()` returns `"BID_STATUS_ACTIVE"`, while the database stores lowercase (`"active"`).

**Fix:** Added an explicit `protoStatusToString` mapping function instead of relying on the generated `.String()`.

---

### 7. Port conflicts vs. service not running

Two distinct failure modes that look similar under pressure:
- `bind: address already in use` → another instance of this service is already running on the port.
- `connection refused` on the Postgres port → the database container isn't up; check `docker ps` and run `docker-compose up -d`.

---

### 8. Changing a shared constructor's signature breaks every call site

**Problem:** Adding a `closeAt` parameter to `NewBidBook` broke three separate call sites (`main.go`, the Replay Engine, and the unit tests) that Go's compiler caught one at a time.

**Fix:** Updated all three. `go build ./...` and `go test ./...` are the fastest way to surface every affected call site after a signature change.

**Open item:** the Replay Engine's call currently passes a placeholder close time rather than restoring the original from replayed events.
