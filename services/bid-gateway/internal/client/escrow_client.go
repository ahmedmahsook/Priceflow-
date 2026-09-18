package client

import (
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