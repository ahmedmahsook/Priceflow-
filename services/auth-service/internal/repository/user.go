package repository

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/auth-service/internal/model"
)

type UserRepository struct {
	db Querier
}

func NewUserRepository(db Querier) *UserRepository {
	return &UserRepository{db: db}
}

func (r *UserRepository) CreateUser(ctx context.Context, user *model.User) error {
	query := `
		INSERT INTO users (
			id,
			email,
			username,
			name,
			password_hash,
			is_admin,
			created_at
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
	`

	_, err := r.db.Exec(
		ctx,
		query,
		user.ID,
		user.Email,
		user.Username,
		user.Name,
		user.PasswordHash,
		user.IsAdmin,
		user.CreatedAt,
	)

	return err
}

func (r *UserRepository) GetUserByEmail(ctx context.Context, email string) (*model.User, error) {
	query := `
		SELECT
			id,
			email,
			username,
			name,
			password_hash,
			is_admin,
			created_at
		FROM users
		WHERE email = $1
	`

	row := r.db.QueryRow(ctx, query, email)

	u := &model.User{}

	if err := row.Scan(
		&u.ID,
		&u.Email,
		&u.Username,
		&u.Name,
		&u.PasswordHash,
		&u.IsAdmin,
		&u.CreatedAt,
	); err != nil {
		return nil, err
	}

	return u, nil
}

func (r *UserRepository) GetUserByID(ctx context.Context, db Querier, userID string) (*model.User, error) {
	query := `
		SELECT
			id,
			email,
			username,
			name,
			password_hash,
			is_admin,
			created_at
		FROM users
		WHERE id = $1
	`

	row := db.QueryRow(ctx, query, userID)

	user := &model.User{}

	if err := row.Scan(
		&user.ID,
		&user.Email,
		&user.Username,
		&user.Name,
		&user.PasswordHash,
		&user.IsAdmin,
		&user.CreatedAt,
	); err != nil {
		return nil, err
	}

	return user, nil
}

func (r *UserRepository) ListUsers(ctx context.Context) ([]*model.User, error) {
	query := `
		SELECT
			id,
			email,
			username,
			name,
			is_admin,
			created_at
		FROM users
		ORDER BY created_at DESC
	`

	rows, err := r.db.Query(ctx, query)
	if err != nil {
		return nil, err
	}

	defer rows.Close()

	var users []*model.User

	for rows.Next() {
		u := &model.User{}

		if err := rows.Scan(
			&u.ID,
			&u.Email,
			&u.Username,
			&u.Name,
			&u.IsAdmin,
			&u.CreatedAt,
		); err != nil {
			return nil, err
		}

		users = append(users, u)
	}

	return users, rows.Err()
}