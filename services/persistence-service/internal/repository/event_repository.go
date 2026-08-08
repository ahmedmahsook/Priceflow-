package repository

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
)

type EventRepository struct {
	db Querier
}

func NewEventRepository(db Querier) *EventRepository {
	return &EventRepository{db: db}
}

func (r *EventRepository) SaveEvent(ctx context.Context, event *model.Event) error {
	query := `
		INSERT INTO events (event_id, event_type, bid_id, payload, created_at)
		VALUES ($1, $2, $3, $4, $5)
	`
	_, err := r.db.Exec(ctx, query,
		event.EventID,
		event.EventType,
		event.BidID,
		event.Payload,
		event.CreatedAt,
	)
	return err
}