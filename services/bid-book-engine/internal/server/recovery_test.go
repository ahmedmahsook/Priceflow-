package server

import (
	"context"
	"testing"
	"time"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-book-engine/internal/service"
	"google.golang.org/grpc"
	"google.golang.org/protobuf/types/known/timestamppb"
)

// fakePersistenceClient implements only the Persistence calls
// required by RecoverBooks.
type fakePersistenceClient struct {
	pb.PersistenceServiceClient

	auctions *pb.ListActiveAuctionsResponse
	events   *pb.ListEventsResponse
}

func (f *fakePersistenceClient) ListActiveAuctions(
	ctx context.Context,
	req *pb.ListActiveAuctionsRequest,
	opts ...grpc.CallOption,
) (*pb.ListActiveAuctionsResponse, error) {
	return f.auctions, nil
}

func (f *fakePersistenceClient) ListEvents(
	ctx context.Context,
	req *pb.ListEventsRequest,
	opts ...grpc.CallOption,
) (*pb.ListEventsResponse, error) {
	return f.events, nil
}

func TestRecoverBooks_CancelledBidIsNotRecovered(t *testing.T) {
	auctionID := "auction-1"

	placedAt := time.Date(
		2026, 8, 18,
		10, 0, 0, 0,
		time.UTC,
	)

	cancelledAt := placedAt.Add(10 * time.Second)

	auction := &pb.Auction{
		Id:       auctionID,
		ClosesAt: timestamppb.New(placedAt.Add(time.Hour)),
	}

	placedPayload := []byte(`{
		"bidder_id": "user-1",
		"price": 1000,
		"submitted_at": "2026-08-18T10:00:00Z",
		"sequence_no": 1
	}`)

	client := &fakePersistenceClient{
		auctions: &pb.ListActiveAuctionsResponse{
			Auctions: []*pb.Auction{
				auction,
			},
		},
		events: &pb.ListEventsResponse{
			Events: []*pb.Event{
				{
					EventId:   "event-place-1",
					EventType: "BID_PLACED",
					BidId:     "bid-1",
					AuctionId: auctionID,
					Payload:   placedPayload,
					CreatedAt: placedAt.Format(time.RFC3339),
				},
				{
					EventId:   "event-cancel-1",
					EventType: "BID_CANCELLED",
					BidId:     "bid-1",
					AuctionId: auctionID,
					Payload:   []byte(`{}`),
					CreatedAt: cancelledAt.Format(time.RFC3339),
				},
			},
		},
	}

	s := &Server{
		Books:             make(map[string]*service.BidBook),
		PersistenceClient: client,
	}

	err := s.RecoverBooks(context.Background())
	if err != nil {
		t.Fatalf("RecoverBooks returned error: %v", err)
	}

	s.BooksMu.RLock()
	book, exists := s.Books[auctionID]
	s.BooksMu.RUnlock()

	if !exists {
		t.Fatal("expected auction book to be recovered")
	}

	if book.SafeLen() != 0 {
		t.Fatalf(
			"expected cancelled bid to be excluded, got %d bids",
			book.SafeLen(),
		)
	}

	if book.Top() != nil {
		t.Fatal("expected no top bid after cancelled bid was replayed")
	}
}

func TestRecoverBooks_LatestPlacedEventIsRecovered(t *testing.T) {
	auctionID := "auction-2"

	firstPlacedAt := time.Date(
		2026, 8, 18,
		10, 0, 0, 0,
		time.UTC,
	)

	secondPlacedAt := firstPlacedAt.Add(10 * time.Second)

	auction := &pb.Auction{
		Id:       auctionID,
		ClosesAt: timestamppb.New(firstPlacedAt.Add(time.Hour)),
	}

	client := &fakePersistenceClient{
		auctions: &pb.ListActiveAuctionsResponse{
			Auctions: []*pb.Auction{
				auction,
			},
		},
		events: &pb.ListEventsResponse{
			Events: []*pb.Event{
				{
					EventId:   "event-place-1",
					EventType: "BID_PLACED",
					BidId:     "bid-1",
					AuctionId: auctionID,
					Payload: []byte(`{
						"bidder_id": "user-1",
						"price": 500,
						"submitted_at": "2026-08-18T10:00:00Z",
						"sequence_no": 1
					}`),
					CreatedAt: firstPlacedAt.Format(time.RFC3339),
				},
				{
					EventId:   "event-place-2",
					EventType: "BID_PLACED",
					BidId:     "bid-2",
					AuctionId: auctionID,
					Payload: []byte(`{
						"bidder_id": "user-2",
						"price": 800,
						"submitted_at": "2026-08-18T10:00:10Z",
						"sequence_no": 2
					}`),
					CreatedAt: secondPlacedAt.Format(time.RFC3339),
				},
			},
		},
	}

	s := &Server{
		Books:             make(map[string]*service.BidBook),
		PersistenceClient: client,
	}

	err := s.RecoverBooks(context.Background())
	if err != nil {
		t.Fatalf("RecoverBooks returned error: %v", err)
	}

	s.BooksMu.RLock()
	book, exists := s.Books[auctionID]
	s.BooksMu.RUnlock()

	if !exists {
		t.Fatal("expected auction book to be recovered")
	}

	if book.SafeLen() != 2 {
		t.Fatalf("expected 2 recovered bids, got %d", book.SafeLen())
	}

	top := book.Top()

	if top == nil {
		t.Fatal("expected top bid, got nil")
	}

	if top.BidID != "bid-2" {
		t.Fatalf("expected bid-2 as top, got %s", top.BidID)
	}

	if top.Price != 800 {
		t.Fatalf("expected top price 800, got %d", top.Price)
	}
}

func TestRecoverBooks_MultipleAuctionsAreSeparated(t *testing.T) {
	auctionA := "auction-a"
	auctionB := "auction-b"

	baseTime := time.Date(
		2026, 8, 18,
		10, 0, 0, 0,
		time.UTC,
	)

	client := &fakePersistenceClient{
		auctions: &pb.ListActiveAuctionsResponse{
			Auctions: []*pb.Auction{
				{
					Id:       auctionA,
					ClosesAt: timestamppb.New(baseTime.Add(time.Hour)),
				},
				{
					Id:       auctionB,
					ClosesAt: timestamppb.New(baseTime.Add(time.Hour)),
				},
			},
		},
		events: &pb.ListEventsResponse{
			Events: []*pb.Event{
				{
					EventId:   "event-a",
					EventType: "BID_PLACED",
					BidId:     "bid-a",
					AuctionId: auctionA,
					Payload: []byte(`{
						"bidder_id": "user-a",
						"price": 500,
						"submitted_at": "2026-08-18T10:00:00Z",
						"sequence_no": 1
					}`),
					CreatedAt: baseTime.Format(time.RFC3339),
				},
				{
					EventId:   "event-b",
					EventType: "BID_PLACED",
					BidId:     "bid-b",
					AuctionId: auctionB,
					Payload: []byte(`{
						"bidder_id": "user-b",
						"price": 900,
						"submitted_at": "2026-08-18T10:00:01Z",
						"sequence_no": 2
					}`),
					CreatedAt: baseTime.Add(time.Second).Format(time.RFC3339),
				},
			},
		},
	}

	s := &Server{
		Books:             make(map[string]*service.BidBook),
		PersistenceClient: client,
	}

	err := s.RecoverBooks(context.Background())
	if err != nil {
		t.Fatalf("RecoverBooks returned error: %v", err)
	}

	s.BooksMu.RLock()
	bookA, existsA := s.Books[auctionA]
	bookB, existsB := s.Books[auctionB]
	s.BooksMu.RUnlock()

	if !existsA || !existsB {
		t.Fatal("expected both auction books to be recovered")
	}

	if bookA.SafeLen() != 1 {
		t.Fatalf("expected auction A to have 1 bid, got %d", bookA.SafeLen())
	}

	if bookB.SafeLen() != 1 {
		t.Fatalf("expected auction B to have 1 bid, got %d", bookB.SafeLen())
	}

	if bookA.Top().BidID != "bid-a" {
		t.Fatalf("expected auction A top bid-a, got %s", bookA.Top().BidID)
	}

	if bookB.Top().BidID != "bid-b" {
		t.Fatalf("expected auction B top bid-b, got %s", bookB.Top().BidID)
	}
}