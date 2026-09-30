package handler

import (
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/gofiber/fiber/v2"
	"strconv"
)

type NotificationHandler struct {
	client pb.NotificationServiceClient
}

func NewNotificationHandler(
	client pb.NotificationServiceClient,
) *NotificationHandler {
	return &NotificationHandler{
		client: client,
	}
}

func (h *NotificationHandler) GetNotifications(c *fiber.Ctx) error {
	userID := c.Locals("user_id")
	if userID == nil {
		return fiber.ErrUnauthorized
	}

	limit := int32(20)
	offset := int32(0)

	if value := c.Query("limit"); value != "" {
		parsed, err := strconv.Atoi(value)
		if err != nil || parsed < 1 {
			return fiber.NewError(
				fiber.StatusBadRequest,
				"invalid limit",
			)
		}

		limit = int32(parsed)
	}

	if value := c.Query("offset"); value != "" {
		parsed, err := strconv.Atoi(value)
		if err != nil || parsed < 0 {
			return fiber.NewError(
				fiber.StatusBadRequest,
				"invalid offset",
			)
		}

		offset = int32(parsed)
	}

	resp, err := h.client.GetNotifications(
		c.Context(),
		&pb.GetNotificationsRequest{
			UserId: userID.(string),
			Limit:  limit,
			Offset: offset,
		},
	)
	if err != nil {
		return fiber.NewError(
			fiber.StatusInternalServerError,
			err.Error(),
		)
	}

	return c.JSON(resp.Notifications)
}

func (h *NotificationHandler) GetUnreadCount(c *fiber.Ctx) error {
	userID := c.Locals("user_id")
	if userID == nil {
		return fiber.ErrUnauthorized
	}

	resp, err := h.client.GetUnreadCount(
		c.Context(),
		&pb.GetUnreadCountRequest{
			UserId: userID.(string),
		},
	)
	if err != nil {
		return fiber.NewError(
			fiber.StatusInternalServerError,
			err.Error(),
		)
	}

	return c.JSON(fiber.Map{
		"unread_count": resp.UnreadCount,
	})
}

func (h *NotificationHandler) MarkNotificationRead(c *fiber.Ctx) error {
	userID := c.Locals("user_id")
	if userID == nil {
		return fiber.ErrUnauthorized
	}

	notificationID := c.Params("id")
	if notificationID == "" {
		return fiber.NewError(
			fiber.StatusBadRequest,
			"notification id is required",
		)
	}

	resp, err := h.client.MarkNotificationRead(
		c.Context(),
		&pb.MarkNotificationReadRequest{
			NotificationId: notificationID,
			UserId:         userID.(string),
		},
	)
	if err != nil {
		return fiber.NewError(
			fiber.StatusInternalServerError,
			err.Error(),
		)
	}

	return c.JSON(resp.Notification)
}

func (h *NotificationHandler) MarkAllNotificationsRead(c *fiber.Ctx) error {
	userID := c.Locals("user_id")
	if userID == nil {
		return fiber.ErrUnauthorized
	}

	resp, err := h.client.MarkAllNotificationsRead(
		c.Context(),
		&pb.MarkAllNotificationsReadRequest{
			UserId: userID.(string),
		},
	)
	if err != nil {
		return fiber.NewError(
			fiber.StatusInternalServerError,
			err.Error(),
		)
	}

	return c.JSON(fiber.Map{
		"updated_count": resp.UpdatedCount,
	})
}