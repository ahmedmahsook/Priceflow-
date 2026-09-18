package client

import (
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

type DisputeClient struct {
	pb.DisputeServiceClient
	conn *grpc.ClientConn
}

func NewDisputeClient(addr string) (*DisputeClient, error) {
	conn, err := grpc.NewClient(
		addr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		return nil, err
	}

	return &DisputeClient{
		DisputeServiceClient: pb.NewDisputeServiceClient(conn),
		conn:                  conn,
	}, nil
}

func (c *DisputeClient) Close() error {
	return c.conn.Close()
}