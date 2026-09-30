package client

import (
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

type NotificationClient struct {
	pb.NotificationServiceClient
	conn *grpc.ClientConn
}

func NewNotificationClient(addr string) (*NotificationClient, error) {
	conn, err := grpc.NewClient(
		addr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		return nil, err
	}

	return &NotificationClient{
		NotificationServiceClient: pb.NewNotificationServiceClient(conn),
		conn:                      conn,
	}, nil
}

func (c *NotificationClient) Close() error {
	return c.conn.Close()
}