package service

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/repository"
)

type EventService struct {
	repo *repository.EventRepository
}

func NewEventService(repo *repository.EventRepository) *EventService {
	return &EventService{repo: repo}
}

func (s *EventService) ListEvents(
	ctx context.Context,
	auctionIDs []string,
	eventTypes []string,
) ([]*model.Event, error) {
	return s.repo.ListEvents(ctx, auctionIDs, eventTypes)
}
