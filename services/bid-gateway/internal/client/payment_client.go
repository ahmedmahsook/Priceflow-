package client

import (
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

type PaymentClient struct {
	pb.PaymentServiceClient
	conn *grpc.ClientConn
}

func NewPaymentClient(addr string) (*PaymentClient, error) {
	conn, err := grpc.NewClient(
		addr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		return nil, err
	}

	return &PaymentClient{
		PaymentServiceClient: pb.NewPaymentServiceClient(conn),
		conn:                  conn,
	}, nil
}

func (c *PaymentClient) Close() error {
	return c.conn.Close()
}