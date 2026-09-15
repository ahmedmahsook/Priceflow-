package client

import (
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

type PersistenceClient struct {
	pb.PersistenceServiceClient
	conn *grpc.ClientConn
}

func NewPersistenceClient(addr string) (*PersistenceClient, error) {
	conn, err := grpc.NewClient(
		addr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		return nil, err
	}

	return &PersistenceClient{
		PersistenceServiceClient: pb.NewPersistenceServiceClient(conn),
		conn:                     conn,
	}, nil
}

func (c *PersistenceClient) Close() error {
	return c.conn.Close()
}
