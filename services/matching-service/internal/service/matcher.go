package service

import (
	"context"
	"fmt"
	"log"
	"time"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/google/uuid"
	"google.golang.org/protobuf/types/known/timestamppb"
)

type Matcher struct {
	bidBookClient      pb.BidBookEngineClient
	persistClient      pb.PersistenceServiceClient
	orderClient        pb.OrderServiceClient
	escrowClient       pb.EscrowServiceClient
	walletClient       pb.WalletServiceClient
	notificationClient pb.NotificationServiceClient
}

func NewMatcher(
	bidBookClient pb.BidBookEngineClient,
	persistClient pb.PersistenceServiceClient,
	escrowClient pb.EscrowServiceClient,
	walletClient pb.WalletServiceClient,
	orderClient pb.OrderServiceClient,
	notificationClient pb.NotificationServiceClient,
) *Matcher {
	return &Matcher{
		bidBookClient:      bidBookClient,
		persistClient:      persistClient,
		orderClient:        orderClient,
		escrowClient:       escrowClient,
		walletClient:       walletClient,
		notificationClient: notificationClient,
	}
}

func (m *Matcher) CheckAndCloseAuctions(ctx context.Context) {
	resp, err := m.persistClient.ListActiveAuctions(
		ctx,
		&pb.ListActiveAuctionsRequest{},
	)
	if err != nil {
		log.Printf("failed to list active auctions: %v", err)
		return
	}

	for _, auction := range resp.Auctions {
		m.processAuction(ctx, auction)
	}
}

func (m *Matcher) processAuction(ctx context.Context, auction *pb.Auction) {
	closesAt := auction.ClosesAt.AsTime()
	if closesAt.After(time.Now()) {
		return
	}

	closeResp, err := m.bidBookClient.CloseAuction(
		ctx,
		&pb.CloseAuctionRequest{
			ItemId:          auction.Id,
			ExpectedCloseAt: auction.ClosesAt,
		},
	)
	if err != nil {
		log.Printf("failed to close auction %s: %v", auction.Id, err)
		return
	}

	if !closeResp.Closed {
		log.Printf(
			"auction %s not closed: %s",
			auction.Id,
			closeResp.Reason,
		)
		return
	}

	_, err = m.persistClient.UpdateAuctionStatus(
		ctx,
		&pb.UpdateAuctionStatusRequest{
			AuctionId: auction.Id,
			Status:    "CLOSED",
		},
	)
	if err != nil {
		log.Printf(
			"failed to mark auction %s as closed: %v",
			auction.Id,
			err,
		)
		return
	}

	topResp, err := m.bidBookClient.GetTopBid(
		ctx,
		&pb.GetTopBidRequest{
			ItemId: auction.Id,
		},
	)
	if err != nil {
		log.Printf(
			"failed to get top bid for %s: %v",
			auction.Id,
			err,
		)
		return
	}

	if !topResp.HasBids {
		log.Printf(
			"auction %s closed with no bids",
			auction.Id,
		)
		return
	}

	activeBidsResp, err := m.bidBookClient.ListActiveBids(
		ctx,
		&pb.ListActiveBidsRequest{
			ItemId: auction.Id,
		},
	)
	if err != nil {
		log.Printf(
			"failed to list active bids for %s: %v",
			auction.Id,
			err,
		)
		return
	}

	log.Printf(
		"auction %s has %d active bids at close",
		auction.Id,
		len(activeBidsResp.Bids),
	)

	// Release every active losing bid.
	for _, bid := range activeBidsResp.Bids {
		if bid.BidId == topResp.TopBid.BidId {
			continue
		}

		_, err := m.walletClient.Release(
			ctx,
			&pb.ReleaseRequest{
				UserId: bid.BidderId,
				Amount: bid.Price,
				ReferenceId: fmt.Sprintf(
					"bid:%s:release",
					bid.BidId,
				),
			},
		)
		if err != nil {
			log.Printf(
				"failed to release losing bid %s — bidder %s — amount %d: %v",
				bid.BidId,
				bid.BidderId,
				bid.Price,
				err,
			)
			return
		}

		log.Printf(
			"released losing bid %s — bidder %s — amount %d",
			bid.BidId,
			bid.BidderId,
			bid.Price,
		)
	}

	matchID := uuid.NewString()

	_, err = m.persistClient.SaveMatch(
		ctx,
		&pb.SaveMatchRequest{
			Match: &pb.Match{
				MatchId:      matchID,
				ItemId:       auction.Id,
				WinningBidId: topResp.TopBid.BidId,
				MatchedAt:    timestamppb.Now(),
			},
		},
	)
	if err != nil {
		log.Printf(
			"failed to save match for auction %s: %v",
			auction.Id,
			err,
		)
		return
	}

	escrowResp, err := m.escrowClient.CreateEscrow(
		ctx,
		&pb.CreateEscrowRequest{
			AuctionId: auction.Id,
			MatchId:   matchID,
			BidId:     topResp.TopBid.BidId,
			BuyerId:   topResp.TopBid.BidderId,
			SellerId:  auction.SellerId,
			Amount:    topResp.TopBid.Price,
		},
	)
	if err != nil {
		log.Printf(
			"failed to create escrow for auction %s: %v",
			auction.Id,
			err,
		)
		return
	}

	if !escrowResp.Success {
		log.Printf(
			"escrow creation rejected for auction %s: %s",
			auction.Id,
			escrowResp.Error,
		)
		return
	}

	// Create the order after escrow has been successfully created.
	orderResp, err := m.orderClient.CreateOrder(
		ctx,
		&pb.CreateOrderRequest{
			AuctionId: auction.Id,
			MatchId:   matchID,
			BuyerId:   topResp.TopBid.BidderId,
			SellerId:  auction.SellerId,
			Amount:    topResp.TopBid.Price,
		},
	)
	if err != nil {
		log.Printf(
			"failed to create order for auction %s: %v",
			auction.Id,
			err,
		)
		return
	}

	if !orderResp.Success {
		log.Printf(
			"order creation rejected for auction %s: %s",
			auction.Id,
			orderResp.Error,
		)
		return
	}

	log.Printf(
		"order created for auction %s — order %s — amount %d",
		auction.Id,
		orderResp.Order.OrderId,
		topResp.TopBid.Price,
	)

	// Mark auction as MATCHED.
	_, err = m.persistClient.UpdateAuctionStatus(
		ctx,
		&pb.UpdateAuctionStatusRequest{
			AuctionId: auction.Id,
			Status:    "MATCHED",
		},
	)
	if err != nil {
		log.Printf(
			"failed to mark auction %s as matched: %v",
			auction.Id,
			err,
		)
		return
	}

	// Create persistent AUCTION_WON notification for the winner.
	_, notificationErr := m.notificationClient.CreateNotification(
		ctx,
		&pb.CreateNotificationRequest{
			UserId:        topResp.TopBid.BidderId,
			Type:          "AUCTION_WON",
			Title:         "You won the auction!",
			Message:       fmt.Sprintf(
				"Congratulations! You won the auction with a bid of %d paise.",
				topResp.TopBid.Price,
			),
			ReferenceType: "AUCTION",
			ReferenceId:   auction.Id,
		},
	)
	if notificationErr != nil {
		log.Printf(
			"failed to create auction won notification for user %s: %v",
			topResp.TopBid.BidderId,
			notificationErr,
		)
	}

	log.Printf(
		"auction %s matched — winner %s at price %d",
		auction.Id,
		topResp.TopBid.BidderId,
		topResp.TopBid.Price,
	)
}

func (m *Matcher) CheckAndOpenAuctions(ctx context.Context) {
	resp, err := m.persistClient.ListScheduledDueAuctions(
		ctx,
		&pb.ListScheduledDueAuctionsRequest{
			Now: timestamppb.Now(),
		},
	)
	if err != nil {
		log.Printf(
			"failed to list scheduled auctions: %v",
			err,
		)
		return
	}

	for _, auction := range resp.Auctions {
		m.openAuction(ctx, auction)
	}
}

func (m *Matcher) openAuction(ctx context.Context, auction *pb.Auction) {
	// First open/create the BidBook.
	_, err := m.bidBookClient.OpenAuction(
		ctx,
		&pb.OpenAuctionRequest{
			ItemId:   auction.Id,
			ClosesAt: auction.ClosesAt,
		},
	)
	if err != nil {
		log.Printf(
			"failed to open bid book for auction %s: %v",
			auction.Id,
			err,
		)
		return
	}

	// Then mark the auction as OPEN in persistence.
	_, err = m.persistClient.UpdateAuctionStatus(
		ctx,
		&pb.UpdateAuctionStatusRequest{
			AuctionId: auction.Id,
			Status:    "OPEN",
		},
	)
	if err != nil {
		log.Printf(
			"failed to open auction %s in persistence: %v",
			auction.Id,
			err,
		)
		return
	}

	log.Printf(
		"auction %s opened (start_at reached)",
		auction.Id,
	)
}

func (m *Matcher) CheckAndRecoverClosedAuctions(ctx context.Context) {
	resp, err := m.persistClient.ListClosedAuctions(
		ctx,
		&pb.ListClosedAuctionsRequest{},
	)
	if err != nil {
		log.Printf(
			"failed to list closed auctions: %v",
			err,
		)
		return
	}

	for _, auction := range resp.Auctions {
		m.recoverAuction(ctx, auction)
	}
}

func (m *Matcher) recoverAuction(
	ctx context.Context,
	auction *pb.Auction,
) {
	matchResp, err := m.persistClient.GetMatchByItemID(
		ctx,
		&pb.GetMatchByItemIDRequest{
			ItemId: auction.Id,
		},
	)
	if err != nil {
		log.Printf(
			"failed to get match for closed auction %s: %v",
			auction.Id,
			err,
		)
		return
	}

	if matchResp.Match == nil {
		log.Printf(
			"closed auction %s has no match, skipping",
			auction.Id,
		)
		return
	}

	// Get the original winning bid.
	bidResp, err := m.persistClient.GetBid(
		ctx,
		&pb.GetBidRequest{
			BidId: matchResp.Match.WinningBidId,
		},
	)
	if err != nil {
		log.Printf(
			"failed to get winning bid for auction %s: %v",
			auction.Id,
			err,
		)
		return
	}

	if bidResp.Bid == nil {
		log.Printf(
			"winning bid not found for auction %s",
			auction.Id,
		)
		return
	}

	// Release every active losing bid.
	activeBidsResp, err := m.bidBookClient.ListActiveBids(
		ctx,
		&pb.ListActiveBidsRequest{
			ItemId: auction.Id,
		},
	)
	if err != nil {
		log.Printf(
			"failed to list active bids for recovered auction %s: %v",
			auction.Id,
			err,
		)
		return
	}

	for _, activeBid := range activeBidsResp.Bids {
		if activeBid.BidId == matchResp.Match.WinningBidId {
			continue
		}

		_, err := m.walletClient.Release(
			ctx,
			&pb.ReleaseRequest{
				UserId: activeBid.BidderId,
				Amount: activeBid.Price,
				ReferenceId: fmt.Sprintf(
					"bid:%s:release",
					activeBid.BidId,
				),
			},
		)
		if err != nil {
			log.Printf(
				"failed to release recovered losing bid %s for bidder %s",
				activeBid.BidId,
				activeBid.BidderId,
			)
			return
		}

		log.Printf(
			"released recovered losing bid %s — bidder %s — amount %d",
			activeBid.BidId,
			activeBid.BidderId,
			activeBid.Price,
		)
	}

	// Check whether escrow already exists.
	escrowResp, err := m.escrowClient.GetEscrowByAuctionID(
		ctx,
		&pb.GetEscrowByAuctionIDRequest{
			AuctionId: auction.Id,
		},
	)

	if err == nil && escrowResp.Success {
		// Escrow already exists. Finish the auction.
		_, err = m.persistClient.UpdateAuctionStatus(
			ctx,
			&pb.UpdateAuctionStatusRequest{
				AuctionId: auction.Id,
				Status:    "MATCHED",
			},
		)
		if err != nil {
			log.Printf(
				"failed to mark auction %s as matched: %v",
				auction.Id,
				err,
			)
		}

		return
	}

	// Escrow doesn't exist, so create it using the original winning bid.
	createEscrowResp, err := m.escrowClient.CreateEscrow(
		ctx,
		&pb.CreateEscrowRequest{
			AuctionId: auction.Id,
			MatchId:   matchResp.Match.MatchId,
			BidId:     bidResp.Bid.BidId,
			BuyerId:   bidResp.Bid.BidderId,
			SellerId:  auction.SellerId,
			Amount:    bidResp.Bid.Price,
		},
	)
	if err != nil {
		log.Printf(
			"failed to retry escrow for auction %s: %v",
			auction.Id,
			err,
		)
		return
	}

	if !createEscrowResp.Success {
		log.Printf(
			"escrow retry rejected for auction %s: %s",
			auction.Id,
			createEscrowResp.Error,
		)
		return
	}

	// Escrow created successfully. Finish the auction.
	_, err = m.persistClient.UpdateAuctionStatus(
		ctx,
		&pb.UpdateAuctionStatusRequest{
			AuctionId: auction.Id,
			Status:    "MATCHED",
		},
	)
	if err != nil {
		log.Printf(
			"failed to mark recovered auction %s as matched: %v",
			auction.Id,
			err,
		)
		return
	}

	log.Printf(
		"auction %s recovered successfully",
		auction.Id,
	)
}