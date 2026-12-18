
package service

import (
    "fmt"
    "sync/atomic"
    "testing"
    "time"
)

func BenchmarkTryPlaceBid(b *testing.B) {
	book := NewBidBook("item1", time.Now().Add(24*time.Hour))
	now := time.Now()

	bids := make([]*Bid, b.N)

	for i := 0; i < b.N; i++ {
		bids[i] = &Bid{
			BidID:    fmt.Sprintf("bid-%d", i),
			BidderID: "benchmark-user",
			ItemID:   "item1",
			Price:    int64(i + 1001),
		}
	}

	b.ReportAllocs()
	b.ResetTimer()

	for i := 0; i < b.N; i++ {
		book.TryPlaceBid(bids[i], now)
	}
}

func BenchmarkSafePush(b *testing.B) {
	book := NewBidBook("item1", time.Now().Add(time.Hour))

	bids := make([]*Bid, b.N)

	for i := 0; i < b.N; i++ {
		bids[i] = &Bid{
			BidID:  fmt.Sprintf("bid-%d", i),
			Price:  int64(i + 1),
		}
	}

	b.ReportAllocs()
	b.ResetTimer()

	for i := 0; i < b.N; i++ {
		book.SafePush(bids[i])
	}
}

func BenchmarkTop(b *testing.B) {
	book := NewBidBook("item1", time.Now().Add(time.Hour))

	for i := 0; i < 1000; i++ {
		book.SafePush(&Bid{
			BidID:  fmt.Sprintf("bid-%d", i),
			Price:  int64(i + 1),
		})
	}

	b.ReportAllocs()
	b.ResetTimer()

	for i := 0; i < b.N; i++ {
		book.Top()
	}
}

func BenchmarkTryPlaceBidParallel(b *testing.B) {
	book := NewBidBook("item1", time.Now().Add(24*time.Hour))

	var counter atomic.Int64

	b.ReportAllocs()
	b.ResetTimer()

	b.RunParallel(func(pb *testing.PB) {
		for pb.Next() {
			n := counter.Add(1)

			book.TryPlaceBid(&Bid{
				BidID:    fmt.Sprintf("bid-%d", n),
				BidderID: "benchmark-user",
				ItemID:   "item1",
				Price:    n,
			}, time.Now())
		}
	})
}
