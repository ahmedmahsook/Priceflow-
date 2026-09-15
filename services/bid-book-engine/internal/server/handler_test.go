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

type fakePersistenceForHandler struct {
	pb.PersistenceServiceClient
}

func (f *fakePersistenceForHandler) SaveBid(
	ctx context.Context,
	req *pb.SaveBidRequest,
	opts ...grpc.CallOption,
) (*pb.SaveBidResponse, error) {
	return &pb.SaveBidResponse{
		Success: true,
	}, nil
}

func (f *fakePersistenceForHandler) UpdateBidStatus(
	ctx context.Context,
	req *pb.UpdateBidStatusRequest,
	opts ...grpc.CallOption,
) (*pb.UpdateBidStatusResponse, error) {
	return &pb.UpdateBidStatusResponse{
		Success: true,
	}, nil
}

func TestPlaceBid_AcceptsValidBid(t *testing.T) {
	itemID := "auction-1"

	book := service.NewBidBook(
		itemID,
		time.Now().Add(time.Minute),
	)

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
		PersistenceClient: &fakePersistenceForHandler{},
	}

	req := &pb.PlaceBidRequest{
		Bid: &pb.Bid{
			BidId:    "bid-1",
			BidderId: "bidder-1",
			ItemId:   itemID,
			Price:    1000,
		},
	}

	resp, err := server.PlaceBid(context.Background(), req)

	if err != nil {
		t.Fatalf("PlaceBid returned error: %v", err)
	}

	if !resp.Accepted {
		t.Fatal("expected bid to be accepted")
	}

	if resp.YourBid == nil {
		t.Fatal("expected YourBid to be returned")
	}

	if resp.YourBid.BidId != "bid-1" {
		t.Fatalf(
			"expected bid ID bid-1, got %s",
			resp.YourBid.BidId,
		)
	}

	if resp.YourBid.BidderId != "bidder-1" {
		t.Fatalf(
			"expected bidder ID bidder-1, got %s",
			resp.YourBid.BidderId,
		)
	}

	if resp.YourBid.ItemId != itemID {
		t.Fatalf(
			"expected item ID %s, got %s",
			itemID,
			resp.YourBid.ItemId,
		)
	}

	if resp.YourBid.Price != 1000 {
		t.Fatalf(
			"expected price 1000, got %d",
			resp.YourBid.Price,
		)
	}

	if !resp.IsTopBid {
		t.Fatal("expected accepted bid to be the top bid")
	}

	if resp.CurrentHighestPrice != 1000 {
		t.Fatalf(
			"expected current highest price 1000, got %d",
			resp.CurrentHighestPrice,
		)
	}

	// Verify that the bid actually reached the BidBook.
	top := book.Top()

	if top == nil {
		t.Fatal("expected BidBook to contain the bid")
	}

	if top.BidID != "bid-1" {
		t.Fatalf(
			"expected top bid bid-1, got %s",
			top.BidID,
		)
	}

	if top.Price != 1000 {
		t.Fatalf(
			"expected top price 1000, got %d",
			top.Price,
		)
	}

	if book.SafeLen() != 1 {
		t.Fatalf(
			"expected BidBook to contain 1 bid, got %d",
			book.SafeLen(),
		)
	}
}
func TestPlaceBid_RejectsWhenAuctionClosed(t *testing.T) {
	itemID := "auction-1"

	book := service.NewBidBook(
		itemID,
		time.Now().Add(time.Minute),
	)

	book.SafeSetStatus(service.AuctionStatusClosed)

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
		PersistenceClient: &fakePersistenceForHandler{},
	}

	req := &pb.PlaceBidRequest{
		Bid: &pb.Bid{
			BidId:    "bid-1",
			BidderId: "bidder-1",
			ItemId:   itemID,
			Price:    1000,
		},
	}

	resp, err := server.PlaceBid(context.Background(), req)

	if err != nil {
		t.Fatalf("PlaceBid returned error: %v", err)
	}

	if resp.Accepted {
		t.Fatal("expected bid to be rejected for closed auction")
	}

	if book.SafeLen() != 0 {
		t.Fatalf(
			"expected no bids in closed auction, got %d",
			book.SafeLen(),
		)
	}
}
func TestPlaceBid_RejectsZeroPrice(t *testing.T) {
	itemID := "auction-1"

	book := service.NewBidBook(
		itemID,
		time.Now().Add(time.Minute),
	)

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
		PersistenceClient: &fakePersistenceForHandler{},
	}

	req := &pb.PlaceBidRequest{
		Bid: &pb.Bid{
			BidId:    "bid-1",
			BidderId: "bidder-1",
			ItemId:   itemID,
			Price:    0,
		},
	}

	resp, err := server.PlaceBid(context.Background(), req)

	if err != nil {
		t.Fatalf("PlaceBid returned error: %v", err)
	}

	if resp.Accepted {
		t.Fatal("expected zero-price bid to be rejected")
	}

	if book.SafeLen() != 0 {
		t.Fatalf(
			"expected no bids after zero-price rejection, got %d",
			book.SafeLen(),
		)
	}
}
func TestPlaceBid_RejectsBidNotHigherThanCurrentTop(t *testing.T) {
	itemID := "auction-1"

	book := service.NewBidBook(
		itemID,
		time.Now().Add(time.Minute),
	)

	// Existing highest bid.
	book.SafePush(&service.Bid{
		BidID:       "bid-1",
		BidderID:    "bidder-1",
		ItemID:      itemID,
		Price:       1000,
		SubmittedAt: time.Now(),
		Status:      service.BidStatusActive,
	})

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
		PersistenceClient: &fakePersistenceForHandler{},
	}

	req := &pb.PlaceBidRequest{
		Bid: &pb.Bid{
			BidId:    "bid-2",
			BidderId: "bidder-2",
			ItemId:   itemID,
			Price:    1000,
		},
	}

	resp, err := server.PlaceBid(context.Background(), req)

	if err != nil {
		t.Fatalf("PlaceBid returned error: %v", err)
	}

	if resp.Accepted {
		t.Fatal("expected bid equal to current highest price to be rejected")
	}

	if resp.CurrentHighestPrice != 1000 {
		t.Fatalf(
			"expected current highest price 1000, got %d",
			resp.CurrentHighestPrice,
		)
	}

	if book.SafeLen() != 1 {
		t.Fatalf(
			"expected BidBook to still contain 1 bid, got %d",
			book.SafeLen(),
		)
	}

	top := book.Top()

	if top == nil {
		t.Fatal("expected existing top bid, got nil")
	}

	if top.BidID != "bid-1" {
		t.Fatalf(
			"expected existing bid-1 to remain top, got %s",
			top.BidID,
		)
	}
}
func TestPlaceBid_RejectsDuplicateBidID(t *testing.T) {
	itemID := "auction-1"

	book := service.NewBidBook(
		itemID,
		time.Now().Add(time.Minute),
	)

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
		PersistenceClient: &fakePersistenceForHandler{},
	}

	firstReq := &pb.PlaceBidRequest{
		Bid: &pb.Bid{
			BidId:    "bid-1",
			BidderId: "bidder-1",
			ItemId:   itemID,
			Price:    1000,
		},
	}

	firstResp, err := server.PlaceBid(context.Background(), firstReq)

	if err != nil {
		t.Fatalf("first PlaceBid returned error: %v", err)
	}

	if !firstResp.Accepted {
		t.Fatal("expected first bid to be accepted")
	}

	secondReq := &pb.PlaceBidRequest{
		Bid: &pb.Bid{
			BidId:    "bid-1",
			BidderId: "bidder-1",
			ItemId:   itemID,
			Price:    1200,
		},
	}

	secondResp, err := server.PlaceBid(context.Background(), secondReq)

	if err != nil {
		t.Fatalf("second PlaceBid returned error: %v", err)
	}

	if secondResp.Accepted {
		t.Fatal("expected duplicate bid ID to be rejected")
	}

	if book.SafeLen() != 1 {
		t.Fatalf(
			"expected exactly 1 bid in BidBook, got %d",
			book.SafeLen(),
		)
	}

	top := book.Top()

	if top == nil {
		t.Fatal("expected existing bid to remain")
	}

	if top.BidID != "bid-1" {
		t.Fatalf(
			"expected bid-1 to remain top, got %s",
			top.BidID,
		)
	}

	if top.Price != 1000 {
		t.Fatalf(
			"expected original price 1000 to remain, got %d",
			top.Price,
		)
	}
}
func TestPlaceBid_RejectsAfterCloseTime(t *testing.T) {
	itemID := "auction-1"

	book := service.NewBidBook(
		itemID,
		time.Now().Add(-time.Second),
	)

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
		PersistenceClient: &fakePersistenceForHandler{},
	}

	req := &pb.PlaceBidRequest{
		Bid: &pb.Bid{
			BidId:    "bid-1",
			BidderId: "bidder-1",
			ItemId:   itemID,
			Price:    1000,
		},
	}

	resp, err := server.PlaceBid(context.Background(), req)

	if err != nil {
		t.Fatalf("PlaceBid returned error: %v", err)
	}

	if resp.Accepted {
		t.Fatal("expected bid after close time to be rejected")
	}

	if book.SafeLen() != 0 {
		t.Fatalf(
			"expected no bids after close time rejection, got %d",
			book.SafeLen(),
		)
	}

	if book.SafeGetStatus() != service.AuctionStatusOpen {
		t.Fatal("expected book status to remain OPEN")
	}
}
func TestPlaceBid_RejectsUnknownAuction(t *testing.T) {
	server := &Server{
		Books:             make(map[string]*service.BidBook),
		PersistenceClient: &fakePersistenceForHandler{},
	}

	req := &pb.PlaceBidRequest{
		Bid: &pb.Bid{
			BidId:    "bid-1",
			BidderId: "bidder-1",
			ItemId:   "unknown-auction",
			Price:    1000,
		},
	}

	resp, err := server.PlaceBid(context.Background(), req)

	if err != nil {
		t.Fatalf("PlaceBid returned error: %v", err)
	}

	if resp.Accepted {
		t.Fatal("expected bid for unknown auction to be rejected")
	}

	if len(server.Books) != 0 {
		t.Fatalf(
			"expected no books to be created, got %d",
			len(server.Books),
		)
	}
}
func TestCancelBid_Success(t *testing.T) {
	itemID := "auction-1"

	book := service.NewBidBook(
		itemID,
		time.Now().Add(time.Minute),
	)

	bid := &service.Bid{
		BidID:       "bid-1",
		BidderID:    "bidder-1",
		ItemID:      itemID,
		Price:       1000,
		SubmittedAt: time.Now(),
		Status:      service.BidStatusActive,
	}

	book.SafePush(bid)

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
		PersistenceClient: &fakePersistenceForHandler{},
	}

	req := &pb.CancelBidRequest{
		ItemId:   itemID,
		BidId:    "bid-1",
		BidderId: "bidder-1",
	}

	resp, err := server.CancelBid(context.Background(), req)

	if err != nil {
		t.Fatalf("CancelBid returned error: %v", err)
	}

	if !resp.Cancelled {
		t.Fatal("expected bid cancellation to succeed")
	}

	if book.SafeLen() != 0 {
		t.Fatalf(
			"expected BidBook to contain 0 bids after cancellation, got %d",
			book.SafeLen(),
		)
	}

	if _, exists := book.Find("bid-1"); exists {
		t.Fatal("expected cancelled bid to be removed from BidBook")
	}
}
func TestCancelBid_RejectsWrongBidder(t *testing.T) {
	itemID := "auction-1"

	book := service.NewBidBook(
		itemID,
		time.Now().Add(time.Minute),
	)

	book.SafePush(&service.Bid{
		BidID:       "bid-1",
		BidderID:    "bidder-1",
		ItemID:      itemID,
		Price:       1000,
		SubmittedAt: time.Now(),
		Status:      service.BidStatusActive,
	})

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
		PersistenceClient: &fakePersistenceForHandler{},
	}

	req := &pb.CancelBidRequest{
		ItemId:   itemID,
		BidId:    "bid-1",
		BidderId: "bidder-2", // Different bidder
	}

	resp, err := server.CancelBid(context.Background(), req)

	if err != nil {
		t.Fatalf("CancelBid returned error: %v", err)
	}

	if resp.Cancelled {
		t.Fatal("expected cancellation to be rejected for wrong bidder")
	}

	if book.SafeLen() != 1 {
		t.Fatalf(
			"expected bid to remain in BidBook, got %d bids",
			book.SafeLen(),
		)
	}

	bid, exists := book.Find("bid-1")

	if !exists {
		t.Fatal("expected original bid to remain")
	}

	if bid.BidderID != "bidder-1" {
		t.Fatalf(
			"expected original bidder bidder-1, got %s",
			bid.BidderID,
		)
	}
}
func TestCancelBid_RejectsUnknownBid(t *testing.T) {
	itemID := "auction-1"

	book := service.NewBidBook(
		itemID,
		time.Now().Add(time.Minute),
	)

	book.SafePush(&service.Bid{
		BidID:       "bid-1",
		BidderID:    "bidder-1",
		ItemID:      itemID,
		Price:       1000,
		SubmittedAt: time.Now(),
		Status:      service.BidStatusActive,
	})

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
		PersistenceClient: &fakePersistenceForHandler{},
	}

	req := &pb.CancelBidRequest{
		ItemId:   itemID,
		BidId:    "does-not-exist",
		BidderId: "bidder-1",
	}

	resp, err := server.CancelBid(context.Background(), req)

	if err != nil {
		t.Fatalf("CancelBid returned error: %v", err)
	}

	if resp.Cancelled {
		t.Fatal("expected cancellation of unknown bid to be rejected")
	}

	if book.SafeLen() != 1 {
		t.Fatalf(
			"expected existing bid to remain, got %d bids",
			book.SafeLen(),
		)
	}

	if _, exists := book.Find("bid-1"); !exists {
		t.Fatal("expected existing bid-1 to remain")
	}
}
func TestCancelBid_RejectsUnknownAuction(t *testing.T) {
	server := &Server{
		Books:             make(map[string]*service.BidBook),
		PersistenceClient: &fakePersistenceForHandler{},
	}

	req := &pb.CancelBidRequest{
		ItemId:   "unknown-auction",
		BidId:    "bid-1",
		BidderId: "bidder-1",
	}

	resp, err := server.CancelBid(context.Background(), req)

	if err != nil {
		t.Fatalf("CancelBid returned error: %v", err)
	}

	if resp.Cancelled {
		t.Fatal("expected cancellation for unknown auction to be rejected")
	}

	if len(server.Books) != 0 {
		t.Fatalf(
			"expected no books to be created, got %d",
			len(server.Books),
		)
	}
}
func TestGetTopBid_ReturnsHighestBid(t *testing.T) {
	itemID := "auction-1"

	book := service.NewBidBook(
		itemID,
		time.Now().Add(time.Minute),
	)

	book.SafePush(&service.Bid{
		BidID:       "bid-1",
		BidderID:    "bidder-1",
		ItemID:      itemID,
		Price:       1000,
		SubmittedAt: time.Now(),
		Status:      service.BidStatusActive,
	})

	book.SafePush(&service.Bid{
		BidID:       "bid-2",
		BidderID:    "bidder-2",
		ItemID:      itemID,
		Price:       1500,
		SubmittedAt: time.Now(),
		Status:      service.BidStatusActive,
	})

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
	}

	req := &pb.GetTopBidRequest{
		ItemId: itemID,
	}

	resp, err := server.GetTopBid(context.Background(), req)

	if err != nil {
		t.Fatalf("GetTopBid returned error: %v", err)
	}

	if !resp.HasBids {
		t.Fatal("expected HasBids to be true")
	}

	if resp.TopBid == nil {
		t.Fatal("expected TopBid to be returned")
	}

	if resp.TopBid.BidId != "bid-2" {
		t.Fatalf(
			"expected highest bid bid-2, got %s",
			resp.TopBid.BidId,
		)
	}

	if resp.TopBid.Price != 1500 {
		t.Fatalf(
			"expected highest price 1500, got %d",
			resp.TopBid.Price,
		)
	}

	if resp.TopBid.BidderId != "bidder-2" {
		t.Fatalf(
			"expected bidder-2, got %s",
			resp.TopBid.BidderId,
		)
	}
}
func TestGetTopBid_NoBids(t *testing.T) {
	itemID := "auction-1"

	book := service.NewBidBook(
		itemID,
		time.Now().Add(time.Minute),
	)

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
	}

	req := &pb.GetTopBidRequest{
		ItemId: itemID,
	}

	resp, err := server.GetTopBid(context.Background(), req)

	if err != nil {
		t.Fatalf("GetTopBid returned error: %v", err)
	}

	if resp.HasBids {
		t.Fatal("expected HasBids to be false")
	}

	if resp.TopBid != nil {
		t.Fatal("expected TopBid to be nil")
	}
}
func TestGetTopBid_UnknownAuction(t *testing.T) {
	server := &Server{
		Books: make(map[string]*service.BidBook),
	}

	req := &pb.GetTopBidRequest{
		ItemId: "unknown-auction",
	}

	resp, err := server.GetTopBid(context.Background(), req)

	if err != nil {
		t.Fatalf("GetTopBid returned error: %v", err)
	}

	if resp.HasBids {
		t.Fatal("expected HasBids to be false for unknown auction")
	}

	if resp.TopBid != nil {
		t.Fatal("expected TopBid to be nil for unknown auction")
	}
}
func TestCloseAuction_Success(t *testing.T) {
	itemID := "auction-1"

	closeAt := time.Now().Add(-time.Second)

	book := service.NewBidBook(itemID, closeAt)

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
	}

	req := &pb.CloseAuctionRequest{
		ItemId:          itemID,
		ExpectedCloseAt: timestamppb.New(closeAt),
	}

	resp, err := server.CloseAuction(context.Background(), req)

	if err != nil {
		t.Fatalf("CloseAuction returned error: %v", err)
	}

	if !resp.Closed {
		t.Fatalf(
			"expected auction to close, reason: %s",
			resp.Reason,
		)
	}

	if resp.AlreadyClosed {
		t.Fatal("expected AlreadyClosed to be false")
	}

	if book.SafeGetStatus() != service.AuctionStatusClosed {
		t.Fatalf(
			"expected book status CLOSED, got %v",
			book.SafeGetStatus(),
		)
	}
}
func TestCloseAuction_RejectsBeforeCloseTime(t *testing.T) {
	itemID := "auction-1"

	closeAt := time.Now().Add(time.Minute)

	book := service.NewBidBook(itemID, closeAt)

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
	}

	req := &pb.CloseAuctionRequest{
		ItemId:          itemID,
		ExpectedCloseAt: timestamppb.New(closeAt),
	}

	resp, err := server.CloseAuction(context.Background(), req)

	if err != nil {
		t.Fatalf("CloseAuction returned error: %v", err)
	}

	if resp.Closed {
		t.Fatal("expected auction to remain open")
	}

	if resp.AlreadyClosed {
		t.Fatal("expected AlreadyClosed to be false")
	}

	if resp.Reason != "close time not yet reached" {
		t.Fatalf(
			"expected reason %q, got %q",
			"close time not yet reached",
			resp.Reason,
		)
	}

	if book.SafeGetStatus() != service.AuctionStatusOpen {
		t.Fatalf(
			"expected book status OPEN, got %v",
			book.SafeGetStatus(),
		)
	}
}
func TestCloseAuction_AlreadyClosed(t *testing.T) {
	itemID := "auction-1"

	closeAt := time.Now().Add(-time.Second)

	book := service.NewBidBook(itemID, closeAt)

	// First close.
	book.SafeClose(closeAt)

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
	}

	req := &pb.CloseAuctionRequest{
		ItemId:          itemID,
		ExpectedCloseAt: timestamppb.New(closeAt),
	}

	resp, err := server.CloseAuction(context.Background(), req)

	if err != nil {
		t.Fatalf("CloseAuction returned error: %v", err)
	}

	if resp.Closed {
		t.Fatal("expected second close to not close the auction again")
	}

	if !resp.AlreadyClosed {
		t.Fatal("expected AlreadyClosed to be true")
	}

	if resp.Reason != "auction already closed" {
		t.Fatalf(
			"expected reason %q, got %q",
			"auction already closed",
			resp.Reason,
		)
	}

	if book.SafeGetStatus() != service.AuctionStatusClosed {
		t.Fatalf(
			"expected book status CLOSED, got %v",
			book.SafeGetStatus(),
		)
	}
}
func TestCloseAuction_UnknownAuction(t *testing.T) {
	server := &Server{
		Books: make(map[string]*service.BidBook),
	}

	req := &pb.CloseAuctionRequest{
		ItemId:          "unknown-auction",
		ExpectedCloseAt: timestamppb.New(time.Now()),
	}

	resp, err := server.CloseAuction(context.Background(), req)

	if err != nil {
		t.Fatalf("CloseAuction returned error: %v", err)
	}

	if resp.Closed {
		t.Fatal("expected unknown auction to not be closed")
	}

	if resp.AlreadyClosed {
		t.Fatal("expected AlreadyClosed to be false")
	}

	if resp.Reason != "auction not found" {
		t.Fatalf(
			"expected reason %q, got %q",
			"auction not found",
			resp.Reason,
		)
	}

	if len(server.Books) != 0 {
		t.Fatalf(
			"expected no books to be created, got %d",
			len(server.Books),
		)
	}
}
func TestOpenAuction_CreatesNewBook(t *testing.T) {
	itemID := "auction-1"
	closeAt := time.Now().Add(time.Minute)

	server := &Server{
		Books: make(map[string]*service.BidBook),
	}

	req := &pb.OpenAuctionRequest{
		ItemId:   itemID,
		ClosesAt: timestamppb.New(closeAt),
	}

	resp, err := server.OpenAuction(context.Background(), req)

	if err != nil {
		t.Fatalf("OpenAuction returned error: %v", err)
	}

	if !resp.Opened {
		t.Fatal("expected auction to be opened")
	}

	server.BooksMu.RLock()
	book, exists := server.Books[itemID]
	server.BooksMu.RUnlock()

	if !exists {
		t.Fatal("expected BidBook to be created")
	}

	if book == nil {
		t.Fatal("expected BidBook to not be nil")
	}

	if book.ItemID != itemID {
		t.Fatalf(
			"expected item ID %s, got %s",
			itemID,
			book.ItemID,
		)
	}

	if book.SafeGetStatus() != service.AuctionStatusOpen {
		t.Fatalf(
			"expected book status OPEN, got %v",
			book.SafeGetStatus(),
		)
	}

	if !book.CloseAt.Equal(closeAt) {
		t.Fatalf(
			"expected close time %v, got %v",
			closeAt,
			book.CloseAt,
		)
	}

	if book.SafeLen() != 0 {
		t.Fatalf(
			"expected new BidBook to have 0 bids, got %d",
			book.SafeLen(),
		)
	}
}
func TestOpenAuction_ExistingBook(t *testing.T) {
	itemID := "auction-1"

	oldCloseAt := time.Now().Add(30 * time.Second)
	newCloseAt := time.Now().Add(2 * time.Minute)

	book := service.NewBidBook(itemID, oldCloseAt)

	// Simulate an existing book that is currently closed.
	book.SafeSetStatus(service.AuctionStatusClosed)

	// Put an existing bid in the book so we can verify
	// that reopening does not create a new BidBook.
	book.SafePush(&service.Bid{
		BidID:       "bid-1",
		BidderID:    "bidder-1",
		ItemID:      itemID,
		Price:       1000,
		SubmittedAt: time.Now(),
		Status:      service.BidStatusActive,
	})

	server := &Server{
		Books: map[string]*service.BidBook{
			itemID: book,
		},
	}

	req := &pb.OpenAuctionRequest{
		ItemId:   itemID,
		ClosesAt: timestamppb.New(newCloseAt),
	}

	resp, err := server.OpenAuction(context.Background(), req)

	if err != nil {
		t.Fatalf("OpenAuction returned error: %v", err)
	}

	if !resp.Opened {
		t.Fatal("expected auction to be opened")
	}

	server.BooksMu.RLock()
	reopenedBook, exists := server.Books[itemID]
	server.BooksMu.RUnlock()

	if !exists {
		t.Fatal("expected existing BidBook to remain in Books")
	}

	if reopenedBook != book {
		t.Fatal("expected existing BidBook to be reused, not replaced")
	}

	if reopenedBook.SafeGetStatus() != service.AuctionStatusOpen {
		t.Fatalf(
			"expected book status OPEN, got %v",
			reopenedBook.SafeGetStatus(),
		)
	}

	if !reopenedBook.CloseAt.Equal(newCloseAt) {
		t.Fatalf(
			"expected close time %v, got %v",
			newCloseAt,
			reopenedBook.CloseAt,
		)
	}

	if reopenedBook.SafeLen() != 1 {
		t.Fatalf(
			"expected existing bid to remain, got %d bids",
			reopenedBook.SafeLen(),
		)
	}

	top := reopenedBook.Top()

	if top == nil {
		t.Fatal("expected existing bid to remain")
	}

	if top.BidID != "bid-1" {
		t.Fatalf(
			"expected bid-1 to remain, got %s",
			top.BidID,
		)
	}
}
