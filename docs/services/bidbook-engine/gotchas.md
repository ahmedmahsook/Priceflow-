# PriceFlow — Gotchas & Sticking Points

An honest log of the concepts that were genuinely confusing during the development of **PriceFlow**, along with the mental models that finally made them click. This serves as both an interview reference ("What was the hardest thing to understand?") and a future learning guide.

---

## 1. Why does `NewBidBook` exist?

### Confusion
I couldn't understand why writing:

```go
&BidBook{ItemID: "item1"}
```

wasn't enough. `NewBidBook()` felt like unnecessary boilerplate.

### What Clicked
Go maps must be initialized with `make()` before writing to them. Otherwise, the program panics.

Slices don't have this requirement—an empty slice is already usable—but maps do.

`NewBidBook()` acts as a single trusted constructor that guarantees every `BidBook` starts with properly initialized maps, so callers never have to remember to do it manually.

---

## 2. What is `x.(*Bid)` doing?

### Confusion
The heap methods use:

```go
Push(x any)
```

and then immediately perform:

```go
bid := x.(*Bid)
```

This looked like magic. Why couldn't `Push` simply receive `*Bid`?

### What Clicked
Go's `container/heap` package is generic. It accepts `any` because it doesn't know what type of data your heap will store.

The type assertion:

```go
x.(*Bid)
```

is simply telling Go:

> "I know this value is actually a `*Bid`; treat it as one."

Without the assertion, the value is only `any`, so fields like `bid.Price` cannot be accessed.

---

## 3. Why lock all five heap methods?

### Confusion
I assumed only `Push()` and `Pop()` needed locking because they modify data.

Locking `Len()`, `Less()`, and `Swap()` felt unnecessary.

### What Clicked
`container/heap` internally calls all five methods during a single heap operation.

For example:

```
heap.Push()
    ├── Push()
    ├── Less()
    └── Swap()
```

If even one of those methods is left unlocked, it creates a race window.

The entire chain must be protected—not just the obvious write operations.

---

## 4. What is `seqCounter`? What does `bb.seqCounter` mean?

### Confusion
The word "dispenser" and the field `seqCounter` felt like different concepts.

I also wasn't fully clear that `bb` is just a variable pointing to a `BidBook`.

### What Clicked
`bb` is simply a variable name that references a `BidBook`.

Different functions may call it `bb`, `b`, or `s.Book`, but they're all pointing to the same object.

`seqCounter` is the "ticket dispenser."

Every new bid executes:

```go
atomic.AddInt64(&bb.seqCounter, 1)
```

which hands out the next sequence number.

---

## 5. How can we cancel any bid instead of only the top one?

### Confusion
I initially thought `byID` was enough to remove any bid.

Then I learned `heap.Remove()` requires an index, not the object itself.

The problem is that heap positions constantly change.

### What Clicked
Each `Bid` stores its current heap position:

```go
index int
```

Whenever `Swap()` runs, those indexes are updated.

The cancellation flow becomes:

```
byID
   ↓
Bid
   ↓
bid.index
   ↓
heap.Remove(...)
```

This allows any bid to be removed efficiently while keeping the heap valid.

---

## 6. Bug: `CancelBid` deadlock (self-lock)

### Problem
This wasn't a misunderstanding—it was a real concurrency bug.

`Remove()` acquired the mutex and then called:

```go
heap.Remove(...)
```

Internally, `heap.Remove()` invoked `Less()`, `Swap()`, and `Pop()`, each of which attempted to acquire the same mutex again.

Go's `sync.Mutex` is **not reentrant**, so the goroutine blocked forever.

### Fix
Remove the outer lock from `Remove()`.

The heap methods already handle locking individually, so the extra lock was both unnecessary and harmful.

### Why It Matters
This is a great interview example because it demonstrates debugging a real concurrency issue rather than just fixing a compile-time error.

---

# Biggest Learning Pattern

Almost every difficult concept became clear only after removing the code entirely.

The process that worked consistently was:

1. Understand the idea using a real-world analogy.
2. Make sure the mental model is correct.
3. Map that analogy back to the code.
4. Only then dive into implementation details.

Trying to understand the code before building the mental model almost always led to confusion.
