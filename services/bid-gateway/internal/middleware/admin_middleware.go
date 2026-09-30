package middleware

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/gofiber/fiber/v2"
)

func Admin(authClient *client.AuthClient) fiber.Handler {
	return func(c *fiber.Ctx) error {
		isAdmin, ok := c.Locals("is_admin").(bool)

		// Super Admin bypass.
		if ok && isAdmin {
			return c.Next()
		}

		userID, ok := c.Locals("user_id").(string)
		if !ok || userID == "" {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"error": "authenticated user required",
			})
		}

		response, err := authClient.GetUserPermissions(
			context.Background(),
			&pb.GetUserPermissionsRequest{
				UserId: userID,
			},
		)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"error": "failed to verify admin access",
			})
		}

		if len(response.GetPermissions()) == 0 {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"error": "admin access required",
			})
		}

		return c.Next()
	}
}