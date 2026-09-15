// internal/handler/match_handler.go
package handler

import (
	"context"

	"errors"
	"github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/jackc/pgx/v5"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
	"google.golang.org/protobuf/types/known/timestamppb"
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
func (s *Server) GetMatchByItemID(
	ctx context.Context,
	req *gen.GetMatchByItemIDRequest,
) (*gen.GetMatchByItemIDResponse, error) {
	match, err := s.matchService.GetMatchByItemID(
		ctx,
		req.ItemId,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, status.Error(codes.NotFound, "match not found")
		}

		return nil, status.Error(codes.Internal, "failed to get match")
	}

	return &gen.GetMatchByItemIDResponse{
		Match: &gen.Match{
			MatchId:      match.MatchID,
			ItemId:       match.ItemID,
			WinningBidId: match.WinningBidID,
			MatchedAt:    timestamppb.New(match.MatchedAt),
		},
	}, nil
}
func (s *Server) ListMatches(
	ctx context.Context,
	req *gen.ListMatchesRequest,
) (*gen.ListMatchesResponse, error) {
	matches, err := s.matchService.ListMatches(ctx)
	if err != nil {
		return nil, err
	}

	pbMatches := make([]*gen.Match, 0, len(matches))
	for _, m := range matches {
		pbMatches = append(pbMatches, &gen.Match{
			MatchId:      m.MatchID,
			ItemId:       m.ItemID,
			WinningBidId: m.WinningBidID,
			MatchedAt:    timestamppb.New(m.MatchedAt),
		})
	}

	return &gen.ListMatchesResponse{
		Matches: pbMatches,
	}, nil
}

func (s *Server) GetMatch(
	ctx context.Context,
	req *gen.GetMatchRequest,
) (*gen.GetMatchResponse, error) {
	match, err := s.matchService.GetMatch(ctx, req.MatchId)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, status.Error(codes.NotFound, "match not found")
		}

		return nil, status.Error(codes.Internal, "failed to get match")
	}

	return &gen.GetMatchResponse{
		Match: &gen.Match{
			MatchId:      match.MatchID,
			ItemId:       match.ItemID,
			WinningBidId: match.WinningBidID,
			MatchedAt:    timestamppb.New(match.MatchedAt),
		},
	}, nil
}
