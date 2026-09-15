package handler

import (
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

type MatchHandler struct {
	persistenceClient *client.PersistenceClient
}

func NewMatchHandler(persistenceClient *client.PersistenceClient) *MatchHandler {
	return &MatchHandler{persistenceClient: persistenceClient}
}

func (h *MatchHandler) ListMatches(c *fiber.Ctx) error {
	resp, err := h.persistenceClient.ListMatches(c.Context(), &pb.ListMatchesRequest{})
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(resp.Matches)
}

func (h *MatchHandler) GetMatch(c *fiber.Ctx) error {
	matchID := c.Params("id")
	if err := uuid.Validate(matchID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "invalid match id"})
	}

	resp, err := h.persistenceClient.GetMatch(c.Context(), &pb.GetMatchRequest{MatchId: matchID})
	if err != nil {
		if status.Code(err) == codes.NotFound {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"error": "match not found",
			})
		}

		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get match",
		})
	}

	return c.JSON(resp.Match)
}
