package client

import (
	"context"
	"fmt"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

type EscrowClient struct {
	pb.EscrowServiceClient
	conn *grpc.ClientConn
}

func NewEscrowClient(addr string) (*EscrowClient, error) {
	conn, err := grpc.NewClient(
		addr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		return nil, err
	}

	return &EscrowClient{
		EscrowServiceClient: pb.NewEscrowServiceClient(conn),
		conn:                 conn,
	}, nil
}

func (c *EscrowClient) Close() error {
	return c.conn.Close()
}

func (c *EscrowClient) GetEscrowIDByAuctionID(ctx context.Context, auctionID string) (string, error) {
	if auctionID == "" {
		return "", fmt.Errorf("auction id is required")
	}

	response, err := c.EscrowServiceClient.GetEscrowByAuctionID(
		ctx,
		&pb.GetEscrowByAuctionIDRequest{
			AuctionId: auctionID,
		},
	)
	if err != nil {
		return "", err
	}

	if !response.GetSuccess() {
		return "", fmt.Errorf("%s", response.GetError())
	}

	if response.GetEscrow() == nil {
		return "", fmt.Errorf("escrow not found")
	}

	return response.GetEscrow().GetEscrowId(), nil
}

func (c *EscrowClient) MarkShipped(ctx context.Context, escrowID string) error {
	if escrowID == "" {
		return fmt.Errorf("escrow id is required")
	}

	response, err := c.EscrowServiceClient.MarkShipped(
		ctx,
		&pb.MarkShippedRequest{
			EscrowId: escrowID,
		},
	)
	if err != nil {
		return err
	}

	if !response.GetSuccess() {
		return fmt.Errorf("%s", response.GetError())
	}

	return nil
}
func (c *EscrowClient) StartProtection(ctx context.Context, escrowID string) error {
	if escrowID == "" {
		return fmt.Errorf("escrow id is required")
	}

	response, err := c.EscrowServiceClient.StartProtection(
		ctx,
		&pb.StartProtectionRequest{
			EscrowId: escrowID,
		},
	)
	if err != nil {
		return err
	}

	if !response.GetSuccess() {
		return fmt.Errorf("%s", response.GetError())
	}

	return nil
}
func (c *EscrowClient) ClaimSettlement(ctx context.Context, escrowID string) error {
	if escrowID == "" {
		return fmt.Errorf("escrow id is required")
	}

	response, err := c.EscrowServiceClient.ClaimSettlement(
		ctx,
		&pb.ClaimSettlementRequest{
			EscrowId: escrowID,
		},
	)
	if err != nil {
		return err
	}

	if !response.GetSuccess() {
		return fmt.Errorf("%s", response.GetError())
	}

	return nil
}
func (c *EscrowClient) TransitionStatus(ctx context.Context, escrowID, status string) error {
	if escrowID == "" {
		return fmt.Errorf("escrow id is required")
	}

	if status == "" {
		return fmt.Errorf("status is required")
	}

	response, err := c.EscrowServiceClient.TransitionStatus(
		ctx,
		&pb.TransitionStatusRequest{
			EscrowId:  escrowID,
			NewStatus: status,
		},
	)
	if err != nil {
		return err
	}

	if !response.GetSuccess() {
		return fmt.Errorf("%s", response.GetError())
	}

	return nil
}