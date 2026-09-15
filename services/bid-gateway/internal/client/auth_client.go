package client

import (
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
)

type AuthClient struct {
	pb.AuthServiceClient
	conn *grpc.ClientConn
}

func NewAuthClient(addr string) (*AuthClient, error) {
	conn, err := grpc.NewClient(addr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		return nil, err
	}

	return &AuthClient{
		AuthServiceClient: pb.NewAuthServiceClient(conn),
		conn:              conn,
	}, nil
}

func (c *AuthClient) Close() error {
	return c.conn.Close()
}
