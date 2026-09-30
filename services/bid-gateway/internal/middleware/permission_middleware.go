package middleware

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/gofiber/fiber/v2"
)

func RequirePermission(authClient *client.AuthClient, permission string) fiber.Handler {
	return func(c *fiber.Ctx) error {
		// Super Admin bypass.
		// Super Admins are identified by the JWT is_admin claim.
		if isAdmin, ok := c.Locals("is_admin").(bool); ok && isAdmin {
			return c.Next()
		}

		userID, ok := c.Locals("user_id").(string)
		if !ok || userID == "" {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"error": "authenticated user required",
			})
		}

		if permission == "" {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"error": "permission is not configured",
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
				"error": "failed to verify permissions",
			})
		}

		for _, perm := range response.GetPermissions() {
			if perm != nil && perm.GetName() == permission {
				return c.Next()
			}
		}

		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"error": "required permission not granted",
		})
	}
}