package handler

import (
	"github.com/gofiber/fiber/v2"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

type AuthHandler struct {
	authClient *client.AuthClient
}

func NewAuthHandler(authClient *client.AuthClient) *AuthHandler {
	return &AuthHandler{authClient: authClient}
}

type signupRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}
type refreshRequest struct {
	RefreshToken string `json:"refresh_token"`
}

func (h *AuthHandler) SignUp(c *fiber.Ctx) error {
	var req signupRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "invalid request body"})
	}

	resp, err := h.authClient.SignUp(c.Context(), &pb.SignUpRequest{
		Email:    req.Email,
		Password: req.Password,
	})
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{"user_id": resp.UserId})
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}
type logoutRequest struct {
	RefreshToken string `json:"refresh_token"`
}

func (h *AuthHandler) Login(c *fiber.Ctx) error {
	var req loginRequest

	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	resp, err := h.authClient.Login(
		c.Context(),
		&pb.LoginRequest{
			Email:    req.Email,
			Password: req.Password,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	c.Cookie(&fiber.Cookie{
		Name:     "access_token",
		Value:    resp.AccessToken,
		HTTPOnly: true,
		Secure:   false,
		SameSite: "Lax",
		Path:     "/",
	})

	c.Cookie(&fiber.Cookie{
		Name:     "refresh_token",
		Value:    resp.RefreshToken,
		HTTPOnly: true,
		Secure:   false,
		SameSite: "Lax",
		Path:     "/",
	})

	return c.JSON(fiber.Map{
		"message": "login successful",
	})
}
func (h *AuthHandler) Refresh(c *fiber.Ctx) error {
	var req refreshRequest

	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	resp, err := h.authClient.RefreshToken(
		c.Context(),
		&pb.RefreshTokenRequest{
			RefreshToken: req.RefreshToken,
		},
	)
	if err != nil {
		if status.Code(err) == codes.Unauthenticated {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"error": "invalid refresh token",
			})
		}

		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to refresh token",
		})
	}

	return c.JSON(fiber.Map{
		"access_token":  resp.AccessToken,
		"refresh_token": resp.RefreshToken,
	})
}
func (h *AuthHandler) Logout(c *fiber.Ctx) error {
	var req logoutRequest

	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	_, err := h.authClient.Logout(
		c.Context(),
		&pb.LogoutRequest{
			RefreshToken: req.RefreshToken,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to logout",
		})
	}

	return c.JSON(fiber.Map{
		"message": "logged out successfully",
	})
}
func (h *AuthHandler) Me(c *fiber.Ctx) error {
    userID, ok := c.Locals("user_id").(string)
    if !ok || userID == "" {
        return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
            "error": "not authenticated",
        })
    }

    isAdmin, _ := c.Locals("is_admin").(bool)

    resp, err := h.authClient.GetUserPermissions(
        c.Context(),
        &pb.GetUserPermissionsRequest{
            UserId: userID,
        },
    )
    if err != nil {
        return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
            "error": "failed to load permissions",
        })
    }

    res := fiber.Map{
        "user_id":     userID,
        "is_admin":    isAdmin,
        "permissions": resp.GetPermissions(),
    }

    if h.authClient != nil {
        usersResp, err := h.authClient.ListUsers(c.Context(), &pb.ListUsersRequest{})
        if err == nil && usersResp != nil {
            for _, u := range usersResp.Users {
                if u.Id == userID {
                    res["name"] = u.Name
                    res["username"] = u.Username
                    res["email"] = u.Email
                    break
                }
            }
        }
    }

    return c.JSON(res)
}
