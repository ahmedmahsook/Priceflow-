package client

import (
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

type BidBookClient struct {
	pb.BidBookEngineClient
	conn *grpc.ClientConn
}

func NewBidBookClient(addr string) (*BidBookClient, error) {
	conn, err := grpc.NewClient(
		addr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		return nil, err
	}

	return &BidBookClient{
		BidBookEngineClient: pb.NewBidBookEngineClient(conn),
		conn:                conn,
	}, nil
}

func (c *BidBookClient) Close() error {
	return c.conn.Close()
}
