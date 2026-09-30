package service

import (
	"context"
	"fmt"
	"time"

	"github.com/ahmedmahsook/priceflow/services/notification-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/notification-service/internal/repository"
	"github.com/google/uuid"
)

type NotificationService struct {
	repo *repository.NotificationRepository
}

func NewNotificationService(repo *repository.NotificationRepository) *NotificationService {
	return &NotificationService{
		repo: repo,
	}
}

func (s *NotificationService) CreateNotification(
	ctx context.Context,
	userID string,
	notificationType string,
	title string,
	message string,
	referenceType string,
	referenceID string,
) (*model.Notification, error) {
	if userID == "" {
		return nil, fmt.Errorf("user id is required")
	}

	if notificationType == "" {
		return nil, fmt.Errorf("notification type is required")
	}

	if title == "" {
		return nil, fmt.Errorf("notification title is required")
	}

	if message == "" {
		return nil, fmt.Errorf("notification message is required")
	}

	notification := &model.Notification{
		NotificationID: uuid.NewString(),
		UserID:         userID,
		Type:           notificationType,
		Title:          title,
		Message:        message,
		ReferenceType:  referenceType,
		ReferenceID:    referenceID,
		IsRead:         false,
		CreatedAt:      time.Now(),
	}

	return s.repo.CreateNotification(ctx, notification)
}

func (s *NotificationService) GetNotifications(
	ctx context.Context,
	userID string,
	limit int,
	offset int,
) ([]*model.Notification, error) {
	if userID == "" {
		return nil, fmt.Errorf("user id is required")
	}

	if limit <= 0 {
		limit = 20
	}

	if limit > 100 {
		limit = 100
	}

	if offset < 0 {
		offset = 0
	}

	return s.repo.GetNotifications(ctx, userID, limit, offset)
}

func (s *NotificationService) GetUnreadCount(
	ctx context.Context,
	userID string,
) (int32, error) {
	if userID == "" {
		return 0, fmt.Errorf("user id is required")
	}

	return s.repo.GetUnreadCount(ctx, userID)
}

func (s *NotificationService) MarkNotificationRead(
	ctx context.Context,
	notificationID string,
	userID string,
) (*model.Notification, error) {
	if notificationID == "" {
		return nil, fmt.Errorf("notification id is required")
	}

	if userID == "" {
		return nil, fmt.Errorf("user id is required")
	}

	return s.repo.MarkNotificationRead(ctx, notificationID, userID)
}

func (s *NotificationService) MarkAllNotificationsRead(
	ctx context.Context,
	userID string,
) (int32, error) {
	if userID == "" {
		return 0, fmt.Errorf("user id is required")
	}

	return s.repo.MarkAllNotificationsRead(ctx, userID)
}
