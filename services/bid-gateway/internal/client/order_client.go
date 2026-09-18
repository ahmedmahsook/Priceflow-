package client

import (
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

type OrderClient struct {
	pb.OrderServiceClient
	conn *grpc.ClientConn
}

func NewOrderClient(addr string) (*OrderClient, error) {
	conn, err := grpc.NewClient(
		addr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		return nil, err
	}

	return &OrderClient{
		OrderServiceClient: pb.NewOrderServiceClient(conn),
		conn:                conn,
	}, nil
}

func (c *OrderClient) Close() error {
	return c.conn.Close()
}