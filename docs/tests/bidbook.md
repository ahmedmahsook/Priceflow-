# PriceFlow --- BidBook Engine Testing Notes

## 1. Purpose of the BidBook Engine

The **BidBook Engine** is PriceFlow's in-memory auction engine. It
maintains active bids for an auction and determines the current winning
bid.

Its main responsibilities are:

-   Store active bids in memory.
-   Find a bid quickly by `BidID`.
-   Find the highest-priority bid quickly.
-   Enforce deterministic bid ordering.
-   Support bid cancellation.
-   Manage auction open/close state.
-   Support soft-close extensions.
-   Replay persisted events after a restart.
-   Recover active auctions after a crash.
-   Expose auction operations through gRPC handlers.
-   Handle concurrent access safely.

The core in-memory structure combines:

``` text
                BidBook
                   |
          +--------+--------+
          |                 |
          v                 v
      Max Heap           HashMap
      bids []*Bid        byID map
          |                 |
          +--------+--------+
                   |
                Same bids
```

The **max heap** makes the winning bid available efficiently, while the
**hashmap** provides efficient lookup by `BidID`. Both structures must
remain consistent.

------------------------------------------------------------------------

# 2. Core BidBook Tests

## 2.1 Basic insertion and top bid

### Test

`TestBidBook_PushAndTop`

We inserted a bid and verified that:

-   The bid was inserted.
-   `Top()` returned the inserted bid.
-   The BidBook contained the expected bid.

### Why it matters

This verifies the fundamental flow:

``` text
SafePush()
    |
    v
   Heap
    |
    v
  Top()
```

If insertion or top retrieval is incorrect, the rest of the auction
logic cannot be trusted.

------------------------------------------------------------------------

## 2.2 Highest price wins

### Test

`TestBidBook_Top_HighestPrice`

Multiple bids with different prices were inserted.

Example:

``` text
Bid A -> 1000
Bid B -> 1500
Bid C -> 1200
```

Expected:

``` text
Top -> Bid B
```

### What it proves

The primary ordering rule works:

> Higher price has higher priority.

------------------------------------------------------------------------

## 2.3 Same price --- earlier submission time wins

### Test

`TestBidBook_Top_EarlierSubmissionTimeWins`

Two bids were given the same price but different submission timestamps.

Example:

``` text
Bid A: price 1000, time 10:00:01
Bid B: price 1000, time 10:00:05
```

Expected:

``` text
Bid A wins
```

### What it proves

The second ordering rule works:

> If prices are equal, the earlier server-side submission time wins.

This gives deterministic behavior when multiple bidders submit the same
price.

------------------------------------------------------------------------

## 2.4 Same price and timestamp --- lower sequence wins

### Test

`TestBidBook_Top_LowerSequenceWins`

Two bids had the same price and the same timestamp, but different
sequence numbers.

Example:

``` text
Bid A -> Sequence 5
Bid B -> Sequence 6
```

Expected:

``` text
Bid A wins
```

### What it proves

The final tie-breaker works:

> If price and submission time are equal, the lower sequence number
> wins.

The complete priority rule is therefore:

``` text
Higher Price
     |
     v
Earlier SubmittedAt
     |
     v
Lower SequenceNo
```

This makes bid ordering deterministic.

------------------------------------------------------------------------

# 3. Bid Removal and Data-Structure Consistency

## 3.1 Remove a bid

### Test

`TestBidBook_RemoveBid`

We inserted bids and removed a specific bid.

We verified:

-   The removed bid disappeared.
-   `Find()` no longer returned it.
-   Other bids remained.
-   Heap ordering remained correct.

### Why it matters

Cancellation depends on removing a bid from both the heap and hashmap
without corrupting either structure.

------------------------------------------------------------------------

## 3.2 Remove the top bid

### Test

`TestBidBook_RemoveTopBid`

Multiple bids were inserted and the current top bid was removed.

Expected:

``` text
Before:
Top -> highest bid

Remove highest bid

After:
Top -> next highest bid
```

### What it proves

Removing the winner correctly promotes the next valid bid.

------------------------------------------------------------------------

## 3.3 Remove the last bid

### Test

`TestBidBook_RemoveLastBid`

A BidBook containing one bid had that bid removed.

We verified:

``` text
SafeLen() == 0
Top() == nil
Find(bidID) == false
```

### Why it matters

This verifies the important transition from a one-bid heap to an empty
heap.

------------------------------------------------------------------------

# 4. Concurrency Testing

## 4.1 Concurrent bid insertion

### Test

`TestBidBook_ConcurrentPush_Invariants`

We performed **100 concurrent bid insertions**.

The test verified:

-   The expected number of bids existed.
-   There were no duplicate IDs.
-   The heap and hashmap remained consistent.
-   Heap ordering remained valid.

### Why it matters

Real auctions can receive many bids concurrently:

``` text
Bidder A --\
Bidder B ---\
Bidder C ----> BidBook
Bidder D ---/
Bidder E --/
```

The BidBook uses synchronization to protect shared in-memory state.

The test verifies that concurrent writes do not corrupt the internal
structures.

------------------------------------------------------------------------

## 4.2 Heap ↔ hashmap consistency

As part of the concurrency invariant test, we verified that bids stored
in the heap correspond correctly to entries in `byID`.

Conceptually:

``` text
Heap contains bid-123
        |
        v
byID["bid-123"]
        |
        v
same logical bid
```

### Why it matters

The two structures serve different purposes:

-   Heap -\> winner lookup.
-   Hashmap -\> bid-ID lookup/cancellation.

If they diverge, the auction could return one bid as the winner while
cancellation or lookup sees different state.

------------------------------------------------------------------------

# 5. Auction Lifecycle Tests

## 5.1 Open/close lifecycle

### Test

`TestBidBook_OpenCloseLifecycle`

A BidBook with a close time already reached was closed.

We verified:

-   Initial status was `OPEN`.
-   `SafeClose()` succeeded.
-   Status became `CLOSED`.

Expected transition:

``` text
OPEN
 |
 v
CLOSED
```

------------------------------------------------------------------------

## 5.2 Closing an already-closed auction

The lifecycle test also attempts to close the auction again.

Expected:

``` text
closed        = false
alreadyClosed = true
```

### Why it matters

This tests idempotent-like close behavior.

Distributed systems commonly retry requests after timeouts. A duplicate
close request should not corrupt state.

------------------------------------------------------------------------

## 5.3 Closing before close time

### Test

`TestBidBook_CloseBeforeCloseTime`

The BidBook had a `CloseAt` value in the future.

Calling `SafeClose()` was expected to fail.

We verified:

-   `closed == false`
-   `alreadyClosed == false`
-   Status remained `OPEN`.
-   The close was rejected because the close time had not been reached.

### Why it matters

The BidBook itself protects against premature auction closure rather
than relying completely on the caller.

------------------------------------------------------------------------

# 6. Soft-Close Tests

## 6.1 Extend close time inside extension window

### Test

`TestBidBook_MaybeExtendClose`

A bid arrived while the auction was inside the configured soft-close
window.

The BidBook extended `CloseAt`.

Conceptually:

``` text
Auction nearly closes
        |
New bid arrives
        |
        v
Inside ExtensionWindow?
        |
       yes
        |
        v
CloseAt extended
```

### Why it matters

This provides anti-sniping behavior and gives other bidders time to
respond to a late bid.

------------------------------------------------------------------------

## 6.2 No extension outside the window

### Test

`TestBidBook_MaybeExtendClose_OutsideWindow`

A bid arrived while there was still significantly more time remaining
than the extension window.

Expected:

``` text
No extension
```

### What it proves

Normal bids do not continuously push the auction's close time forward.

------------------------------------------------------------------------

## 6.3 Exact extension-window boundary

### Test

`TestBidBook_MaybeExtendClose_AtExactBoundary`

The remaining time was exactly equal to `ExtensionWindow`.

The implementation checks:

``` go
remaining > 0 && remaining < b.ExtensionWindow
```

Therefore the exact boundary does **not** extend the auction.

### Why it matters

Timing boundary conditions are common sources of bugs. This test
documents and locks down the intended behavior.

------------------------------------------------------------------------

# 7. Replay Tests

The BidBook is an in-memory component. If the process crashes, its
memory disappears.

Recovery therefore requires rebuilding the in-memory state from durable
information.

``` text
BidBook process crashes
        |
        v
In-memory state lost
        |
        v
Persisted events loaded
        |
        v
ReplayBidBook()
        |
        v
BidBook reconstructed
```

------------------------------------------------------------------------

## 7.1 Replay one bid

### Test

`TestReplayBidBook_SingleBid`

A single `BidPlacedEvent` was replayed.

We verified:

-   One bid was reconstructed.
-   The correct bid became top.
-   Price was preserved.
-   The recovered bid was active.

------------------------------------------------------------------------

## 7.2 Highest price after replay

### Test

`TestReplayBidBook_HighestPriceWins`

Multiple bid events were replayed.

Expected:

``` text
highest price -> Top()
```

### What it proves

Recovered state follows the same heap ordering rules as live state.

------------------------------------------------------------------------

## 7.3 Timestamp ordering after replay

### Test

`TestReplayBidBook_SamePriceEarlierTimestampWins`

Two replayed bids had the same price but different timestamps.

Expected:

``` text
earlier timestamp -> winner
```

This verifies that crash recovery preserves the original auction
ordering.

------------------------------------------------------------------------

## 7.4 Sequence ordering after replay

### Test

`TestReplayBidBook_SamePriceAndTimestampLowerSequenceWins`

Two replayed bids had:

``` text
same price
same timestamp
different sequence numbers
```

Expected:

``` text
lower sequence -> winner
```

Again, replay preserves deterministic ordering.

------------------------------------------------------------------------

## 7.5 Restore sequence counter

### Test

`TestReplayBidBook_RestoresSequenceCounter`

Recovered events contained existing sequence numbers.

The replay logic restores `seqCounter` to the highest recovered
sequence.

Example:

``` text
Recovered:
Sequence 1
Sequence 2
Sequence 7

seqCounter -> 7

Next live bid -> Sequence 8
```

### Why it matters

Without restoring the sequence counter, a restarted engine could assign
sequence numbers that conflict with recovered history.

------------------------------------------------------------------------

## 7.6 Empty replay

### Test

`TestReplayBidBook_EmptyEvents`

No bid events were supplied.

We verified:

-   BidBook was created.
-   It contained zero bids.
-   `Top()` returned nil.
-   `CloseAt` was preserved.

### Why it matters

An active auction can legitimately have no bids when the engine
restarts.

------------------------------------------------------------------------

## 7.7 Deterministic replay

### Test

`TestReplayBidBook_Deterministic`

The same event history was replayed more than once.

We verified that replay produced the same:

-   Top bid ID.
-   Price.
-   Sequence number.

### Why it matters

Given the same durable history, recovery should reconstruct the same
logical state.

``` text
Same events
   |       |
   v       v
Replay A  Replay B
   |       |
   +---+---+
       |
       v
 Same winner
```

------------------------------------------------------------------------

# 8. Full Recovery Tests

`RecoverBooks()` goes beyond `ReplayBidBook()` by retrieving active
auctions and their events from the Persistence Service and rebuilding
the server's `Books` map.

------------------------------------------------------------------------

## 8.1 Cancelled bid is not recovered

### Test

`TestRecoverBooks_CancelledBidIsNotRecovered`

Event history:

``` text
BID_PLACED
    |
    v
BID_CANCELLED
```

Expected recovered state:

``` text
BidBook exists
0 active bids
Top() == nil
```

### Why it matters

Recovery must reconstruct the **latest logical state**, not simply treat
every historical `BID_PLACED` event as currently active.

------------------------------------------------------------------------

## 8.2 Active placed bids are recovered

### Test

`TestRecoverBooks_LatestPlacedEventIsRecovered`

Multiple placed bids were returned by persistence.

We verified:

-   Both active bids were reconstructed.
-   The expected higher-price bid became top.

------------------------------------------------------------------------

## 8.3 Multiple auctions remain separated

### Test

`TestRecoverBooks_MultipleAuctionsAreSeparated`

Events for multiple auctions were returned during recovery.

We verified:

``` text
auction-1 -> its own BidBook -> its own bids
auction-2 -> its own BidBook -> its own bids
```

### Why it matters

Recovery must never accidentally mix bids from different auctions.

------------------------------------------------------------------------

# 9. Recovery Failure Tests

Recovery depends on the Persistence Service. We therefore tested
dependency failures instead of testing only the happy path.

------------------------------------------------------------------------

## 9.1 `ListActiveAuctions` failure

### Test

`TestRecoverBooks_ListActiveAuctionsError`

The fake Persistence Service returns an error while listing active
auctions.

We verified:

-   `RecoverBooks()` returns the error.
-   No BidBooks are created.

### What it protects

Recovery does not pretend to succeed when the initial durable-state
query fails.

------------------------------------------------------------------------

## 9.2 `ListEvents` failure

### Test

`TestRecoverBooks_ListEventsError`

Active auctions were successfully returned, but retrieving their events
failed.

We verified:

-   `RecoverBooks()` returns the error.
-   No recovered books are created.

### Why it matters

An auction should not be reconstructed without the event history
required to rebuild its bid state.

------------------------------------------------------------------------

## 9.3 Invalid event payload

### Test

`TestRecoverBooks_InvalidEventPayload`

Persistence returned a `BID_PLACED` event containing malformed JSON.

Expected:

``` text
json.Unmarshal()
      |
      v
    error
      |
      v
RecoverBooks() fails
```

We verified that recovery did not silently construct a BidBook from
corrupted event data.

### Why it matters

Failing recovery is safer than silently recovering incorrect auction
state.

------------------------------------------------------------------------

# 10. gRPC Handler Tests

After testing the underlying BidBook, we tested the server layer that
other PriceFlow services actually call.

The request path is:

``` text
Client / Service
       |
       v
    gRPC API
       |
       v
    handler.go
       |
       v
     BidBook
```

This matters because correct internal data structures do not
automatically mean the API layer is correct.

------------------------------------------------------------------------

# 11. `PlaceBid` Handler Tests

## 11.1 Valid bid accepted

### Test

`TestPlaceBid_AcceptsValidBid`

We created an open auction and submitted a valid bid.

We verified the response:

-   `Accepted == true`
-   `YourBid` was returned.
-   Bid ID was correct.
-   Bidder ID was correct.
-   Item/auction ID was correct.
-   Price was correct.
-   `IsTopBid == true`
-   `CurrentHighestPrice` was correct.

We also verified internal state:

-   The bid actually reached the BidBook.
-   BidBook length became 1.
-   `Top()` returned the submitted bid.

### Why it matters

This verifies the complete handler-to-BidBook happy path.

------------------------------------------------------------------------

## 11.2 Closed auction rejects bids

### Test

`TestPlaceBid_RejectsWhenAuctionClosed`

The BidBook status was set to `CLOSED`.

A new bid was submitted.

Expected:

``` text
Accepted = false
BidBook remains unchanged
```

### What it proves

Auction lifecycle status is enforced at the API boundary.

------------------------------------------------------------------------

## 11.3 Zero-price bid rejected

### Test

`TestPlaceBid_RejectsZeroPrice`

A bid with:

``` text
Price = 0
```

was submitted.

Expected:

``` text
Accepted = false
```

The BidBook remained empty.

### What it proves

The handler enforces the `Price > 0` validation rule.

------------------------------------------------------------------------

## 11.4 Bid not higher than current top rejected

### Test

`TestPlaceBid_RejectsBidNotHigherThanCurrentTop`

An existing bid had price `1000`.

A second bid attempted price `1000`.

Expected:

``` text
Accepted = false
CurrentHighestPrice = 1000
```

The original bid remained top.

### Why it matters

The handler currently requires a new live bid to be strictly higher than
the current highest bid.

------------------------------------------------------------------------

## 11.5 Duplicate Bid ID rejected

### Test

`TestPlaceBid_RejectsDuplicateBidID`

A bid with ID `bid-1` was accepted.

Another request attempted to use the same Bid ID with a different price.

We verified:

-   Second request was rejected.
-   BidBook still contained exactly one bid.
-   Original bid price remained unchanged.

### Distributed-systems significance

A client can retry a request if the response is lost:

``` text
Client -> PlaceBid(bid-1)
           accepted

response lost

Client -> PlaceBid(bid-1) again
           |
           v
        rejected
```

The duplicate request does not create or mutate a second logical bid.

------------------------------------------------------------------------

## 11.6 Bid after `CloseAt` rejected

### Test

`TestPlaceBid_RejectsAfterCloseTime`

The BidBook status remained `OPEN`, but its `CloseAt` was already in the
past.

The bid was rejected.

We verified:

-   `Accepted == false`
-   No bid was inserted.
-   Status remained `OPEN`.

### Why it matters

Status and time are independent protections.

Even if the Matching Service has not yet changed the lifecycle status to
`CLOSED`, the BidBook handler will not accept a bid after the close
deadline.

------------------------------------------------------------------------

## 11.7 Unknown auction rejected

### Test

`TestPlaceBid_RejectsUnknownAuction`

A bid targeted an auction that did not exist in the server's `Books`
map.

We verified:

-   Bid was rejected.
-   No BidBook was automatically created.

### Why it matters

`PlaceBid` cannot accidentally create auction state. Auction
creation/opening remains an explicit lifecycle operation.

------------------------------------------------------------------------

# 12. `CancelBid` Handler Tests

## 12.1 Successful cancellation

### Test

`TestCancelBid_Success`

An existing active bid was cancelled by its correct bidder.

We verified:

-   `Cancelled == true`
-   BidBook length became 0.
-   `Find(bidID)` returned false.

### What it proves

The handler correctly removes the bid from in-memory state.

------------------------------------------------------------------------

## 12.2 Wrong bidder cannot cancel

### Test

`TestCancelBid_RejectsWrongBidder`

Example:

``` text
bid-1 belongs to bidder-1

bidder-2 -> CancelBid(bid-1)
```

Expected:

``` text
Cancelled = false
```

We verified that the original bid remained unchanged.

### Why it matters

A cancellation request cannot remove a bid belonging to a different
bidder.

------------------------------------------------------------------------

## 12.3 Unknown bid cancellation rejected

### Test

`TestCancelBid_RejectsUnknownBid`

The auction existed, but the requested bid did not.

Expected:

``` text
Cancelled = false
```

The existing BidBook state remained unchanged.

------------------------------------------------------------------------

## 12.4 Unknown auction cancellation rejected

### Test

`TestCancelBid_RejectsUnknownAuction`

The cancellation targeted an auction that did not exist.

Expected:

``` text
Cancelled = false
```

No auction state was created.

------------------------------------------------------------------------

# 13. `GetTopBid` Handler Tests

## 13.1 Highest bid returned

### Test

`TestGetTopBid_ReturnsHighestBid`

The BidBook contained bids with prices such as:

``` text
bid-1 -> 1000
bid-2 -> 1500
```

Expected:

``` text
HasBids = true
TopBid = bid-2
Price = 1500
```

### What it proves

The gRPC read path correctly converts the internal winning `service.Bid`
into a protobuf `pb.Bid`.

------------------------------------------------------------------------

## 13.2 Existing auction with no bids

### Test

`TestGetTopBid_NoBids`

The auction existed but its BidBook was empty.

Expected:

``` text
HasBids = false
TopBid = nil
```

------------------------------------------------------------------------

## 13.3 Unknown auction

### Test

`TestGetTopBid_UnknownAuction`

The requested auction did not exist.

Expected:

``` text
HasBids = false
TopBid = nil
```

------------------------------------------------------------------------

# 14. `CloseAuction` Handler Tests

## 14.1 Successful close

### Test

`TestCloseAuction_Success`

The auction's close time had already been reached.

`CloseAuction()` was called with the expected close time.

We verified:

``` text
Closed = true
AlreadyClosed = false
Status = CLOSED
```

### Why it matters

This verifies both the API response and the actual in-memory lifecycle
transition.

------------------------------------------------------------------------

## 14.2 Reject close before close time

### Test

`TestCloseAuction_RejectsBeforeCloseTime`

The close deadline was still in the future.

Expected:

``` text
Closed = false
AlreadyClosed = false
Reason = "close time not yet reached"
Status remains OPEN
```

------------------------------------------------------------------------

## 14.3 Already-closed auction

### Test

`TestCloseAuction_AlreadyClosed`

The auction had already been closed before another close request
arrived.

Expected:

``` text
Closed = false
AlreadyClosed = true
Reason = "auction already closed"
Status remains CLOSED
```

### Distributed-systems significance

This protects against duplicate/retried close requests.

------------------------------------------------------------------------

## 14.4 Unknown auction

### Test

`TestCloseAuction_UnknownAuction`

A close request targeted a nonexistent auction.

Expected:

``` text
Closed = false
AlreadyClosed = false
Reason = "auction not found"
```

No BidBook was created.

------------------------------------------------------------------------

# 15. `OpenAuction` Handler Tests

## 15.1 Create a new BidBook

### Test

`TestOpenAuction_CreatesNewBook`

`OpenAuction()` was called when no BidBook existed.

We verified:

-   `Opened == true`
-   A BidBook was created.
-   Correct `ItemID` was stored.
-   Status was `OPEN`.
-   `CloseAt` was correct.
-   New book contained zero bids.

### What it proves

The Matching Service can explicitly initialize an auction in the BidBook
Engine before bidding starts.

------------------------------------------------------------------------

## 15.2 Open an existing BidBook

### Test

`TestOpenAuction_ExistingBook`

An existing BidBook was reopened with a new close time.

We verified:

-   The same BidBook object was reused.
-   Existing bids were preserved.
-   Status became `OPEN`.
-   `CloseAt` was updated.
-   Existing bid remained available.

### Why it matters

Replacing an existing BidBook could silently lose in-memory bids. This
test verifies that `OpenAuction()` reuses the existing book.

------------------------------------------------------------------------

# 16. Race Detector Testing

After adding the handler tests, we ran:

``` bash
go test -race ./services/bid-book-engine/...
```

The first run exposed a panic in the **test fake**, not in the BidBook
implementation.

The fake persistence client implemented `SaveBid()` but did not
implement `UpdateBidStatus()`.

`CancelBid()` performs persistence asynchronously:

``` text
CancelBid()
    |
    +--> remove bid
    |
    +--> goroutine
             |
             v
       persistCancel()
             |
             v
       UpdateBidStatus()
```

Because the fake's embedded persistence client was nil, the asynchronous
call panicked.

We fixed the test fake by implementing `UpdateBidStatus()`.

The race detector was then run again.

Final result:

``` text
go test -race ./services/bid-book-engine/...

cmd                  [no test files]
cmd/testclient       [no test files]
internal/server      PASS
internal/service     PASS
```

### What this means

At this checkpoint:

-   The full BidBook Engine test suite passes.
-   The tested concurrent BidBook operations do not report data races.
-   The handler tests run successfully under the race detector.
-   Asynchronous persistence paths used by the tests are safely mocked.

Passing `-race` does **not** mathematically prove that no race can ever
exist, but it gives significantly stronger confidence in the concurrent
paths exercised by the suite.

------------------------------------------------------------------------

# 17. Important Bugs / Problems Discovered During Testing

Testing was useful not only for confirming working code. It also exposed
real problems.

## 17.1 Persistence fake missing asynchronous cancellation behavior

Normal tests initially appeared successful.

Running the complete suite under `-race` exposed:

``` text
panic: invalid memory address or nil pointer dereference
```

The call path was:

``` text
CancelBid()
   |
   v
go persistCancel()
   |
   v
UpdateBidStatus()
   |
   v
nil embedded fake client
```

### Fix

The handler test fake was expanded to implement:

``` go
UpdateBidStatus(...)
```

### Lesson

When production code starts asynchronous work, tests must account for
those asynchronous dependencies as well.

A test can appear to pass while a goroutine is still executing.

------------------------------------------------------------------------

# 18. Previously Verified Core Consistency Issue

Outside this specific automated-test phase, the project had already
uncovered an important distributed consistency bug in the real core
flow.

Originally the Matching Service could update PostgreSQL to:

``` text
Auction = OPEN
```

without successfully opening/creating the corresponding BidBook.

That produced:

``` text
PostgreSQL
Auction = OPEN

BidBook Engine
Auction book = missing
```

Then:

``` text
PlaceBid()
    |
    v
"book not found"
    |
    v
bid rejected
```

The flow was corrected so that the Matching Service opens the BidBook
before updating the durable auction status.

### Distributed-systems lesson

Two successful operations in different services are **not automatically
one atomic transaction**.

This is an important PriceFlow design lesson that should be revisited
later when failure/retry/idempotency testing is expanded.

------------------------------------------------------------------------

# 19. Current BidBook Engine Test Coverage Summary

At this checkpoint we have verified:

  Area                                        Status
  ------------------------------------------- --------
  Basic bid insertion                         ✅
  Top bid lookup                              ✅
  Highest-price ordering                      ✅
  Timestamp tie-breaking                      ✅
  Sequence tie-breaking                       ✅
  Bid removal                                 ✅
  Remove top bid                              ✅
  Remove last bid                             ✅
  Heap ↔ hashmap consistency                  ✅
  Concurrent insertion                        ✅
  Auction open/close lifecycle                ✅
  Early close rejection                       ✅
  Already-closed handling                     ✅
  Soft-close extension                        ✅
  Outside-window behavior                     ✅
  Exact soft-close boundary                   ✅
  Single-bid replay                           ✅
  Replay ordering                             ✅
  Replay sequence restoration                 ✅
  Empty replay                                ✅
  Deterministic replay                        ✅
  Cancelled-bid recovery                      ✅
  Multiple-auction recovery                   ✅
  Persistence recovery failures               ✅
  Malformed recovery payload                  ✅
  `PlaceBid` success                          ✅
  `PlaceBid` validation/rejection paths       ✅
  Duplicate Bid ID protection                 ✅
  `CancelBid` success                         ✅
  `CancelBid` authorization/rejection paths   ✅
  `GetTopBid` paths                           ✅
  `CloseAuction` paths                        ✅
  `OpenAuction` paths                         ✅
  Full race-detector run                      ✅

------------------------------------------------------------------------

# 20. What We Have Not Claimed Yet

This checkpoint does **not** mean the entire PriceFlow auction system is
fully tested.

Important later testing still includes:

-   Persistence Service repository/service behavior.
-   Real PostgreSQL integration tests.
-   Matching Service tests.
-   Cross-service integration tests.
-   Persistence failure after an in-memory bid has already been
    accepted.
-   Persistence failure after an in-memory cancellation.
-   Retry semantics across service boundaries.
-   Stronger idempotency guarantees.
-   Crash timing between memory mutation and persistence.
-   Soft-close persistence failure scenarios.
-   Matching retries and duplicate match prevention.
-   Full end-to-end automated auction lifecycle tests.
-   Load/stress testing.
-   Service restart testing against real durable state.

These belong to later testing phases rather than endlessly extending
BidBook unit tests.

------------------------------------------------------------------------

# 21. Current Testing Checkpoint

The BidBook Engine has reached a useful testing checkpoint.

``` text
BidBook core logic
        |
        v
Unit tests              ✅
        |
        v
Concurrency invariants  ✅
        |
        v
Replay tests            ✅
        |
        v
Recovery tests          ✅
        |
        v
gRPC handler tests      ✅
        |
        v
Race detector           ✅
```

The next planned testing phase is:

``` text
BidBook Engine
      ✅
      |
      v
Persistence Service
      |
      v
Matching Service
      |
      v
Cross-service integration
      |
      v
Failure / retry / idempotency
```

The goal is not to maximize the number of tests. The goal is to verify
the important invariants and failure boundaries of each service before
moving to the next layer.
