package repository

import (
	"context"
	"time"
)

type RefreshToken struct {
	ID        string
	UserID    string
	TokenHash string
	ExpiresAt time.Time
	RevokedAt *time.Time
	CreatedAt time.Time
}

type RefreshTokenRepository struct {
	db Querier
}

func NewRefreshTokenRepository(db Querier) *RefreshTokenRepository {
	return &RefreshTokenRepository{
		db: db,
	}
}

func (r *RefreshTokenRepository) CreateRefreshToken(
	ctx context.Context,
	db Querier,
	rt *RefreshToken,
) error {
	query := `
		INSERT INTO refresh_tokens (
			id,
			user_id,
			token_hash,
			expires_at,
			created_at
		)
		VALUES ($1, $2, $3, $4, $5)
	`

	_, err := db.Exec(
		ctx,
		query,
		rt.ID,
		rt.UserID,
		rt.TokenHash,
		rt.ExpiresAt,
		rt.CreatedAt,
	)

	return err
}

func (r *RefreshTokenRepository) GetByTokenHash(
	ctx context.Context,
	db Querier,
	tokenHash string,
) (*RefreshToken, error) {
	query := `
		SELECT
			id,
			user_id,
			token_hash,
			expires_at,
			revoked_at,
			created_at
		FROM refresh_tokens
		WHERE token_hash = $1
	`

	row := db.QueryRow(ctx, query, tokenHash)

	rt := &RefreshToken{}

	if err := row.Scan(
		&rt.ID,
		&rt.UserID,
		&rt.TokenHash,
		&rt.ExpiresAt,
		&rt.RevokedAt,
		&rt.CreatedAt,
	); err != nil {
		return nil, err
	}

	return rt, nil
}

func (r *RefreshTokenRepository) RevokeToken(
	ctx context.Context,
	db Querier,
	tokenHash string,
) error {
	query := `
		UPDATE refresh_tokens
		SET revoked_at = now()
		WHERE token_hash = $1
	`

	_, err := db.Exec(ctx, query, tokenHash)

	return err
}
