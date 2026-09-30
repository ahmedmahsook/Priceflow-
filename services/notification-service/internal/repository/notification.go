package repository

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/notification-service/internal/model"
)

type NotificationRepository struct {
	db Querier
}

func NewNotificationRepository(db Querier) *NotificationRepository {
	return &NotificationRepository{db: db}
}

func (r *NotificationRepository) CreateNotification(
	ctx context.Context,
	notification *model.Notification,
) (*model.Notification, error) {
	query := `
		INSERT INTO notifications (
			notification_id,
			user_id,
			type,
			title,
			message,
			reference_type,
			reference_id,
			is_read,
			created_at
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING
			notification_id,
			user_id,
			type,
			title,
			message,
			reference_type,
			reference_id,
			is_read,
			created_at
	`

	result := &model.Notification{}

	err := r.db.QueryRow(
		ctx,
		query,
		notification.NotificationID,
		notification.UserID,
		notification.Type,
		notification.Title,
		notification.Message,
		notification.ReferenceType,
		notification.ReferenceID,
		notification.IsRead,
		notification.CreatedAt,
	).Scan(
		&result.NotificationID,
		&result.UserID,
		&result.Type,
		&result.Title,
		&result.Message,
		&result.ReferenceType,
		&result.ReferenceID,
		&result.IsRead,
		&result.CreatedAt,
	)
	if err != nil {
		return nil, err
	}

	return result, nil
}

func (r *NotificationRepository) GetNotifications(
	ctx context.Context,
	userID string,
	limit int,
	offset int,
) ([]*model.Notification, error) {
	query := `
		SELECT
			notification_id,
			user_id,
			type,
			title,
			message,
			reference_type,
			reference_id,
			is_read,
			created_at
		FROM notifications
		WHERE user_id = $1
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3
	`

	rows, err := r.db.Query(ctx, query, userID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var notifications []*model.Notification

	for rows.Next() {
		notification := &model.Notification{}

		if err := rows.Scan(
			&notification.NotificationID,
			&notification.UserID,
			&notification.Type,
			&notification.Title,
			&notification.Message,
			&notification.ReferenceType,
			&notification.ReferenceID,
			&notification.IsRead,
			&notification.CreatedAt,
		); err != nil {
			return nil, err
		}

		notifications = append(notifications, notification)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return notifications, nil
}

func (r *NotificationRepository) GetUnreadCount(
	ctx context.Context,
	userID string,
) (int32, error) {
	query := `
		SELECT COUNT(*)
		FROM notifications
		WHERE user_id = $1
		  AND is_read = FALSE
	`

	var count int32

	if err := r.db.QueryRow(ctx, query, userID).Scan(&count); err != nil {
		return 0, err
	}

	return count, nil
}

func (r *NotificationRepository) MarkNotificationRead(
	ctx context.Context,
	notificationID string,
	userID string,
) (*model.Notification, error) {
	query := `
		UPDATE notifications
		SET is_read = TRUE
		WHERE notification_id = $1
		  AND user_id = $2
		RETURNING
			notification_id,
			user_id,
			type,
			title,
			message,
			reference_type,
			reference_id,
			is_read,
			created_at
	`

	result := &model.Notification{}

	err := r.db.QueryRow(
		ctx,
		query,
		notificationID,
		userID,
	).Scan(
		&result.NotificationID,
		&result.UserID,
		&result.Type,
		&result.Title,
		&result.Message,
		&result.ReferenceType,
		&result.ReferenceID,
		&result.IsRead,
		&result.CreatedAt,
	)
	if err != nil {
		return nil, err
	}

	return result, nil
}

func (r *NotificationRepository) MarkAllNotificationsRead(
	ctx context.Context,
	userID string,
) (int32, error) {
	query := `
		UPDATE notifications
		SET is_read = TRUE
		WHERE user_id = $1
		  AND is_read = FALSE
	`

	result, err := r.db.Exec(ctx, query, userID)
	if err != nil {
		return 0, err
	}

	return int32(result.RowsAffected()), nil
}
