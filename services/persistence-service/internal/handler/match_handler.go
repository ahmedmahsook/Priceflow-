// internal/handler/match_handler.go
package handler

import (
	"context"

	"github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
)

func (s *Server) SaveMatch(ctx context.Context, req *gen.SaveMatchRequest) (*gen.SaveMatchResponse, error) {
	match := &model.Match{
		MatchID:      req.Match.MatchId,
		ItemID:       req.Match.ItemId,
		WinningBidID: req.Match.WinningBidId,
		MatchedAt:    req.Match.MatchedAt.AsTime(),
	}

	if err := s.matchService.SaveMatch(ctx, match); err != nil {
		return &gen.SaveMatchResponse{Success: false, Error: err.Error()}, nil
	}

	return &gen.SaveMatchResponse{Success: true}, nil
}