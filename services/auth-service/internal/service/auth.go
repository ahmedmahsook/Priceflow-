package service

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	authjwt "github.com/ahmedmahsook/priceflow/services/auth-service/internal/jwt"
	"github.com/ahmedmahsook/priceflow/services/auth-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/auth-service/internal/repository"
)

var ErrEmailTaken = errors.New("email already registered")
var ErrInvalidCredentials = errors.New("invalid email or password")
var ErrInvalidRefreshToken = errors.New("invalid refresh token")

const (
	accessTokenTTL  = 24 * time.Hour
	refreshTokenTTL = 7 * 24 * time.Hour
)

type AuthService struct {
	repo        *repository.UserRepository
	refreshRepo *repository.RefreshTokenRepository
	pool        *pgxpool.Pool
	jwtSecret   []byte
}

func NewAuthService(
	repo *repository.UserRepository,
	refreshRepo *repository.RefreshTokenRepository,
	pool *pgxpool.Pool,
	jwtSecret []byte,
) *AuthService {
	return &AuthService{
		repo:        repo,
		refreshRepo: refreshRepo,
		pool:        pool,
		jwtSecret:   jwtSecret,
	}
}

func (s *AuthService) Register(ctx context.Context, email, password, username, name string) (*model.User, error) {
	_, err := s.repo.GetUserByEmail(ctx, email)

	if err == nil {
		return nil, ErrEmailTaken
	}

	if !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}

	hash, err := HashPassword(password)
	if err != nil {
		return nil, err
	}

	user := &model.User{
		ID:           uuid.NewString(),
		Email:        email,
		Username:     username,
		Name:         name,
		PasswordHash: hash,
		IsAdmin:      false,
		CreatedAt:    time.Now(),
	}

	if err := s.repo.CreateUser(ctx, user); err != nil {
		return nil, err
	}

	return user, nil
}

func (s *AuthService) Login(ctx context.Context, email, password string) (*model.User, string, error) {
	user, err := s.repo.GetUserByEmail(ctx, email)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			// Don't reveal whether the email exists.
			return nil, "", ErrInvalidCredentials
		}

		return nil, "", err
	}

	if !CheckPassword(password, user.PasswordHash) {
		return nil, "", ErrInvalidCredentials
	}

	rawToken, tokenHash, err := generateRefreshToken()
	if err != nil {
		return nil, "", err
	}

	refreshToken := &repository.RefreshToken{
		ID:        uuid.NewString(),
		UserID:    user.ID,
		TokenHash: tokenHash,
		ExpiresAt: time.Now().Add(refreshTokenTTL),
		CreatedAt: time.Now(),
	}

	if err := s.refreshRepo.CreateRefreshToken(ctx, s.pool, refreshToken); err != nil {
		return nil, "", err
	}

	return user, rawToken, nil
}

// service layer

func (s *AuthService) RefreshToken(ctx context.Context, rawToken string) (accessToken, newRefreshToken string, err error) {
	tokenHash := hashToken(rawToken)

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return "", "", err
	}
	defer tx.Rollback(ctx)

	existing, err := s.refreshRepo.GetByTokenHash(ctx, tx, tokenHash)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return "", "", ErrInvalidRefreshToken
		}

		return "", "", err
	}

	if existing.RevokedAt != nil || time.Now().After(existing.ExpiresAt) {
		return "", "", ErrInvalidRefreshToken
	}

	user, err := s.repo.GetUserByID(ctx, tx, existing.UserID)
	if err != nil {
		return "", "", err
	}

	if err := s.refreshRepo.RevokeToken(ctx, tx, tokenHash); err != nil {
		return "", "", err
	}

	newRawToken, newTokenHash, err := generateRefreshToken()
	if err != nil {
		return "", "", err
	}

	now := time.Now()

	newRT := &repository.RefreshToken{
		ID:        uuid.NewString(),
		UserID:    existing.UserID,
		TokenHash: newTokenHash,
		ExpiresAt: now.Add(refreshTokenTTL),
		CreatedAt: now,
	}

	if err := s.refreshRepo.CreateRefreshToken(ctx, tx, newRT); err != nil {
		return "", "", err
	}

	if err := tx.Commit(ctx); err != nil {
		return "", "", err
	}

	accessToken, err = authjwt.GenerateToken(
		user.ID,
		user.IsAdmin,
		s.jwtSecret,
		accessTokenTTL,
	)
	if err != nil {
		return "", "", err
	}

	return accessToken, newRawToken, nil
}

// service layer

func (s *AuthService) Logout(ctx context.Context, rawToken string) error {
	tokenHash := hashToken(rawToken)

	if err := s.refreshRepo.RevokeToken(ctx, s.pool, tokenHash); err != nil {
		return err
	}

	return nil
}
func (s *AuthService) ListUsers(ctx context.Context) ([]*model.User, error) {
	users, err := s.repo.ListUsers(ctx)
	if err != nil {
		return nil, err
	}

	return users, nil
}
