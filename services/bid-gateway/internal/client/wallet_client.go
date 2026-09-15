package client

import (
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

type WalletClient struct {
	pb.WalletServiceClient
	conn *grpc.ClientConn
}

func NewWalletClient(addr string) (*WalletClient, error) {
	conn, err := grpc.NewClient(
		addr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		return nil, err
	}

	return &WalletClient{
		WalletServiceClient: pb.NewWalletServiceClient(conn),
		conn:                conn,
	}, nil
}

func (c *WalletClient) Close() error {
	return c.conn.Close()
}