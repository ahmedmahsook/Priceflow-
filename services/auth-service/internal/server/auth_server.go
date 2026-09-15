package server

import (
	"context"
	"errors"
	"time"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	authjwt "github.com/ahmedmahsook/priceflow/services/auth-service/internal/jwt"
	"github.com/ahmedmahsook/priceflow/services/auth-service/internal/service"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

const accessTokenTTL = 24 * time.Hour

type Server struct {
	pb.UnimplementedAuthServiceServer
	authService *service.AuthService
	jwtSecret   []byte
}

func NewServer(authService *service.AuthService, jwtSecret []byte) *Server {
	return &Server{
		authService: authService,
		jwtSecret:   jwtSecret,
	}
}

func (s *Server) SignUp(ctx context.Context, req *pb.SignUpRequest) (*pb.SignUpResponse, error) {
	user, err := s.authService.Register(ctx, req.Email, req.Password)
	if err != nil {
		if errors.Is(err, service.ErrEmailTaken) {
			return nil, errors.New("email already registered")
		}
		return nil, err
	}

	return &pb.SignUpResponse{
		UserId: user.ID,
	}, nil
}

func (s *Server) Login(ctx context.Context, req *pb.LoginRequest) (*pb.LoginResponse, error) {
	user, refreshToken, err := s.authService.Login(ctx, req.Email, req.Password)

	if err != nil {
		if errors.Is(err, service.ErrInvalidCredentials) {
			return nil, status.Error(codes.Unauthenticated, "invalid email or password")
		}

		return nil, status.Error(codes.Internal, "failed to authenticate user")
	}

	token, err := authjwt.GenerateToken(user.ID, user.IsAdmin, s.jwtSecret, accessTokenTTL)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to generate access token")
	}

	return &pb.LoginResponse{
		AccessToken:  token,
		RefreshToken: refreshToken,
	}, nil
}

// gRPC server

func (s *Server) RefreshToken(ctx context.Context, req *pb.RefreshTokenRequest) (*pb.RefreshTokenResponse, error) {
	accessToken, newRefreshToken, err := s.authService.RefreshToken(ctx, req.RefreshToken)

	if err != nil {
		if errors.Is(err, service.ErrInvalidRefreshToken) {
			return nil, status.Error(codes.Unauthenticated, "invalid refresh token")
		}

		return nil, status.Error(codes.Internal, "failed to refresh token")
	}

	return &pb.RefreshTokenResponse{
		AccessToken:  accessToken,
		RefreshToken: newRefreshToken,
	}, nil
}

// gRPC server

func (s *Server) Logout(ctx context.Context, req *pb.LogoutRequest) (*pb.LogoutResponse, error) {
	err := s.authService.Logout(ctx, req.RefreshToken)

	if err != nil {
		return nil, status.Error(codes.Internal, "failed to logout")
	}

	return &pb.LogoutResponse{}, nil
}
func (s *Server) ListUsers(
	ctx context.Context,
	req *pb.ListUsersRequest,
) (*pb.ListUsersResponse, error) {
	users, err := s.authService.ListUsers(ctx)
	if err != nil {
		return nil, status.Error(codes.Internal, "failed to list users")
	}

	pbUsers := make([]*pb.AdminUser, 0, len(users))

	for _, user := range users {
		pbUsers = append(pbUsers, &pb.AdminUser{
			Id:        user.ID,
			Email:     user.Email,
			IsAdmin:   user.IsAdmin,
			CreatedAt: user.CreatedAt.Format(time.RFC3339),
		})
	}

	return &pb.ListUsersResponse{
		Users: pbUsers,
	}, nil
}
