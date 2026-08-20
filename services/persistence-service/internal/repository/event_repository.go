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
		INSERT INTO events (
			event_id,
			event_type,
			bid_id,
			auction_id,
			payload,
			created_at
		)
		VALUES ($1, $2, $3, $4, $5, $6)
	`

	_, err := r.db.Exec(ctx, query,
		event.EventID,
		event.EventType,
		event.BidID,
		event.AuctionID,
		event.Payload,
		event.CreatedAt,
	)

	return err
}
func (r *EventRepository) ListEvents(
	ctx context.Context,
	auctionIDs []string,
	eventTypes []string,
) ([]*model.Event, error) {
	query := `
		SELECT event_id, event_type, bid_id, auction_id, payload, created_at
		FROM events
		WHERE auction_id = ANY($1)
		  AND event_type = ANY($2)
		ORDER BY created_at ASC
	`

	rows, err := r.db.Query(ctx, query, auctionIDs, eventTypes)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var events []*model.Event

	for rows.Next() {
		event := &model.Event{}

		if err := rows.Scan(
			&event.EventID,
			&event.EventType,
			&event.BidID,
			&event.AuctionID,
			&event.Payload,
			&event.CreatedAt,
		); err != nil {
			return nil, err
		}

		events = append(events, event)
	}

	return events, rows.Err()
}
