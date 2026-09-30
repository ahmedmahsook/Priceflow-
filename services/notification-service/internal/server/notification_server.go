package server

import (
	"context"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/notification-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/notification-service/internal/service"
	"google.golang.org/protobuf/types/known/timestamppb"
)
type NotificationServer struct {
	pb.UnimplementedNotificationServiceServer
	notificationService *service.NotificationService
}

func NewNotificationServer(notificationService *service.NotificationService) *NotificationServer {
	return &NotificationServer{
		notificationService: notificationService,
	}
}

func (s *NotificationServer) CreateNotification(
	ctx context.Context,
	req *pb.CreateNotificationRequest,
) (*pb.CreateNotificationResponse, error) {
	notification, err := s.notificationService.CreateNotification(
		ctx,
		req.UserId,
		req.Type,
		req.Title,
		req.Message,
		req.ReferenceType,
		req.ReferenceId,
	)
	if err != nil {
		return nil, err
	}

	return &pb.CreateNotificationResponse{
		Notification: toProtoNotification(notification),
	}, nil
}

func (s *NotificationServer) GetNotifications(
	ctx context.Context,
	req *pb.GetNotificationsRequest,
) (*pb.GetNotificationsResponse, error) {
	notifications, err := s.notificationService.GetNotifications(
		ctx,
		req.UserId,
		int(req.Limit),
		int(req.Offset),
	)
	if err != nil {
		return nil, err
	}

	resp := &pb.GetNotificationsResponse{
		Notifications: make([]*pb.Notification, 0, len(notifications)),
	}

	for _, notification := range notifications {
		resp.Notifications = append(
			resp.Notifications,
			toProtoNotification(notification),
		)
	}

	return resp, nil
}

func (s *NotificationServer) GetUnreadCount(
	ctx context.Context,
	req *pb.GetUnreadCountRequest,
) (*pb.GetUnreadCountResponse, error) {
	count, err := s.notificationService.GetUnreadCount(
		ctx,
		req.UserId,
	)
	if err != nil {
		return nil, err
	}

	return &pb.GetUnreadCountResponse{
		UnreadCount: count,
	}, nil
}

func (s *NotificationServer) MarkNotificationRead(
	ctx context.Context,
	req *pb.MarkNotificationReadRequest,
) (*pb.MarkNotificationReadResponse, error) {
	notification, err := s.notificationService.MarkNotificationRead(
		ctx,
		req.NotificationId,
		req.UserId,
	)
	if err != nil {
		return nil, err
	}

	return &pb.MarkNotificationReadResponse{
		Notification: toProtoNotification(notification),
	}, nil
}

func (s *NotificationServer) MarkAllNotificationsRead(
	ctx context.Context,
	req *pb.MarkAllNotificationsReadRequest,
) (*pb.MarkAllNotificationsReadResponse, error) {
	count, err := s.notificationService.MarkAllNotificationsRead(
		ctx,
		req.UserId,
	)
	if err != nil {
		return nil, err
	}

	return &pb.MarkAllNotificationsReadResponse{
		UpdatedCount: count,
	}, nil
}

func toProtoNotification(
	notification *model.Notification,
) *pb.Notification {
	return &pb.Notification{
		NotificationId: notification.NotificationID,
		UserId:         notification.UserID,
		Type:           notification.Type,
		Title:          notification.Title,
		Message:        notification.Message,
		ReferenceType:  notification.ReferenceType,
		ReferenceId:    notification.ReferenceID,
		IsRead:         notification.IsRead,
		CreatedAt:      timestamppb.New(notification.CreatedAt),
	}
}