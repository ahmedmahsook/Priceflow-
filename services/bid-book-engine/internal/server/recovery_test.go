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

	listActiveAuctionsErr error
	listEventsErr         error
}

func (f *fakePersistenceClient) ListActiveAuctions(
	ctx context.Context,
	req *pb.ListActiveAuctionsRequest,
	opts ...grpc.CallOption,
) (*pb.ListActiveAuctionsResponse, error) {

	if f.listActiveAuctionsErr != nil {
		return nil, f.listActiveAuctionsErr
	}

	return f.auctions, nil
}

func (f *fakePersistenceClient) ListEvents(
	ctx context.Context,
	req *pb.ListEventsRequest,
	opts ...grpc.CallOption,
) (*pb.ListEventsResponse, error) {

	if f.listEventsErr != nil {
		return nil, f.listEventsErr
	}

	return f.events, nil
}

func TestRecoverBooks_CancelledBidIsNotRecovered(t *testing.T) {
	auctionID := "auction-1"
	bidID := "bid-1"

	client := &fakePersistenceClient{
		auctions: &pb.ListActiveAuctionsResponse{
			Auctions: []*pb.Auction{
				{
					Id:       auctionID,
					ClosesAt: timestamppb.New(time.Now().Add(time.Hour)),
				},
			},
		},

		events: &pb.ListEventsResponse{
			Events: []*pb.Event{
				{
					AuctionId: auctionID,
					BidId:     bidID,
					EventType: "BID_PLACED",
					Payload: []byte(`{
						"bidder_id":"bidder-1",
						"price":1000,
						"submitted_at":"2026-01-01T10:00:00Z",
						"sequence_no":1
					}`),
				},
				{
					AuctionId: auctionID,
					BidId:     bidID,
					EventType: "BID_CANCELLED",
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
		t.Fatalf("RecoverBooks failed: %v", err)
	}

	s.BooksMu.RLock()
	book, ok := s.Books[auctionID]
	s.BooksMu.RUnlock()

	if !ok {
		t.Fatal("expected auction book to be recovered")
	}

	if book.SafeLen() != 0 {
		t.Fatalf("expected cancelled bid to not be recovered, got %d bids", book.SafeLen())
	}

	if top := book.Top(); top != nil {
		t.Fatalf("expected no top bid, got %v", top.BidID)
	}
}

func TestRecoverBooks_LatestPlacedEventIsRecovered(t *testing.T) {
	auctionID := "auction-1"

	client := &fakePersistenceClient{
		auctions: &pb.ListActiveAuctionsResponse{
			Auctions: []*pb.Auction{
				{
					Id:       auctionID,
					ClosesAt: timestamppb.New(time.Now().Add(time.Hour)),
				},
			},
		},

		events: &pb.ListEventsResponse{
			Events: []*pb.Event{
				{
					AuctionId: auctionID,
					BidId:     "bid-1",
					EventType: "BID_PLACED",
					Payload: []byte(`{
						"bidder_id":"bidder-1",
						"price":500,
						"submitted_at":"2026-01-01T10:00:00Z",
						"sequence_no":1
					}`),
				},
				{
					AuctionId: auctionID,
					BidId:     "bid-2",
					EventType: "BID_PLACED",
					Payload: []byte(`{
						"bidder_id":"bidder-2",
						"price":800,
						"submitted_at":"2026-01-01T10:01:00Z",
						"sequence_no":2
					}`),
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
		t.Fatalf("RecoverBooks failed: %v", err)
	}

	s.BooksMu.RLock()
	book, ok := s.Books[auctionID]
	s.BooksMu.RUnlock()

	if !ok {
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
		t.Fatalf("expected bid-2 to be top, got %s", top.BidID)
	}

	if top.Price != 800 {
		t.Fatalf("expected top price 800, got %d", top.Price)
	}
}

func TestRecoverBooks_MultipleAuctionsAreSeparated(t *testing.T) {
	auction1 := "auction-1"
	auction2 := "auction-2"

	client := &fakePersistenceClient{
		auctions: &pb.ListActiveAuctionsResponse{
			Auctions: []*pb.Auction{
				{
					Id:       auction1,
					ClosesAt: timestamppb.New(time.Now().Add(time.Hour)),
				},
				{
					Id:       auction2,
					ClosesAt: timestamppb.New(time.Now().Add(time.Hour)),
				},
			},
		},

		events: &pb.ListEventsResponse{
			Events: []*pb.Event{
				{
					AuctionId: auction1,
					BidId:     "bid-1",
					EventType: "BID_PLACED",
					Payload: []byte(`{
						"bidder_id":"bidder-1",
						"price":1000,
						"submitted_at":"2026-01-01T10:00:00Z",
						"sequence_no":1
					}`),
				},
				{
					AuctionId: auction2,
					BidId:     "bid-2",
					EventType: "BID_PLACED",
					Payload: []byte(`{
						"bidder_id":"bidder-2",
						"price":2000,
						"submitted_at":"2026-01-01T10:00:00Z",
						"sequence_no":1
					}`),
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
		t.Fatalf("RecoverBooks failed: %v", err)
	}

	s.BooksMu.RLock()
	book1, ok1 := s.Books[auction1]
	book2, ok2 := s.Books[auction2]
	s.BooksMu.RUnlock()

	if !ok1 {
		t.Fatal("expected auction-1 book to be recovered")
	}

	if !ok2 {
		t.Fatal("expected auction-2 book to be recovered")
	}

	if book1.SafeLen() != 1 {
		t.Fatalf("expected auction-1 to have 1 bid, got %d", book1.SafeLen())
	}

	if book2.SafeLen() != 1 {
		t.Fatalf("expected auction-2 to have 1 bid, got %d", book2.SafeLen())
	}

	top1 := book1.Top()
	if top1 == nil {
		t.Fatal("expected auction-1 top bid")
	}

	if top1.BidID != "bid-1" {
		t.Fatalf("expected auction-1 top bid-1, got %s", top1.BidID)
	}

	top2 := book2.Top()
	if top2 == nil {
		t.Fatal("expected auction-2 top bid")
	}

	if top2.BidID != "bid-2" {
		t.Fatalf("expected auction-2 top bid-2, got %s", top2.BidID)
	}
}

func TestRecoverBooks_ListActiveAuctionsError(t *testing.T) {
	expectedErr := context.DeadlineExceeded

	client := &fakePersistenceClient{
		listActiveAuctionsErr: expectedErr,
	}

	s := &Server{
		Books:             make(map[string]*service.BidBook),
		PersistenceClient: client,
	}

	err := s.RecoverBooks(context.Background())

	if err == nil {
		t.Fatal("expected error, got nil")
	}

	if err != expectedErr {
		t.Fatalf("expected %v, got %v", expectedErr, err)
	}

	s.BooksMu.RLock()
	defer s.BooksMu.RUnlock()

	if len(s.Books) != 0 {
		t.Fatalf("expected no books after recovery failure, got %d", len(s.Books))
	}
}

func TestRecoverBooks_ListEventsError(t *testing.T) {
	expectedErr := context.DeadlineExceeded

	client := &fakePersistenceClient{
		auctions: &pb.ListActiveAuctionsResponse{
			Auctions: []*pb.Auction{
				{
					Id:       "auction-1",
					ClosesAt: timestamppb.New(time.Now().Add(time.Hour)),
				},
			},
		},
		listEventsErr: expectedErr,
	}

	s := &Server{
		Books:             make(map[string]*service.BidBook),
		PersistenceClient: client,
	}

	err := s.RecoverBooks(context.Background())

	if err == nil {
		t.Fatal("expected error, got nil")
	}

	if err != expectedErr {
		t.Fatalf("expected %v, got %v", expectedErr, err)
	}

	s.BooksMu.RLock()
	defer s.BooksMu.RUnlock()

	if len(s.Books) != 0 {
		t.Fatalf("expected no books after recovery failure, got %d", len(s.Books))
	}
}
func TestRecoverBooks_InvalidEventPayload(t *testing.T) {
	client := &fakePersistenceClient{
		auctions: &pb.ListActiveAuctionsResponse{
			Auctions: []*pb.Auction{
				{
					Id:       "auction-1",
					ClosesAt: timestamppb.New(time.Now().Add(time.Hour)),
				},
			},
		},
		events: &pb.ListEventsResponse{
			Events: []*pb.Event{
				{
					AuctionId: "auction-1",
					BidId:     "bid-1",
					EventType: "BID_PLACED",
					Payload:   []byte(`this is not valid json`),
				},
			},
		},
	}

	s := &Server{
		Books:             make(map[string]*service.BidBook),
		PersistenceClient: client,
	}

	err := s.RecoverBooks(context.Background())

	if err == nil {
		t.Fatal("expected error for invalid event payload, got nil")
	}

	s.BooksMu.RLock()
	defer s.BooksMu.RUnlock()

	if len(s.Books) != 0 {
		t.Fatalf(
			"expected no books after recovery failure, got %d",
			len(s.Books),
		)
	}
}
