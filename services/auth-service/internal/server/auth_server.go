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
	rbacService *service.RBACService
	jwtSecret   []byte
}

func NewServer(authService *service.AuthService, rbacService *service.RBACService, jwtSecret []byte) *Server {
	return &Server{
		authService: authService,
		rbacService: rbacService,
		jwtSecret:   jwtSecret,
	}
}

func (s *Server) SignUp(ctx context.Context, req *pb.SignUpRequest) (*pb.SignUpResponse, error) {
	user, err := s.authService.Register(ctx, req.Email, req.Password, req.Username, req.Name)
	if err != nil {
		if errors.Is(err, service.ErrEmailTaken) {
			return nil, errors.New("email already registered")
		}

		return nil, err
	}

	return &pb.SignUpResponse{
		UserId:   user.ID,
		Username: user.Username,
		Name:     user.Name,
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

func (s *Server) Logout(ctx context.Context, req *pb.LogoutRequest) (*pb.LogoutResponse, error) {
	err := s.authService.Logout(ctx, req.RefreshToken)

	if err != nil {
		return nil, status.Error(codes.Internal, "failed to logout")
	}

	return &pb.LogoutResponse{}, nil
}

func (s *Server) ListUsers(ctx context.Context, req *pb.ListUsersRequest) (*pb.ListUsersResponse, error) {
	users, err := s.authService.ListUsers(ctx)

	if err != nil {
		return nil, status.Error(codes.Internal, "failed to list users")
	}

	pbUsers := make([]*pb.AdminUser, 0, len(users))

	for _, user := range users {
		pbUsers = append(pbUsers, &pb.AdminUser{
			Id:        user.ID,
			Email:     user.Email,
			Username:  user.Username,
			Name:      user.Name,
			IsAdmin:   user.IsAdmin,
			CreatedAt: user.CreatedAt.Format(time.RFC3339),
		})
	}

	return &pb.ListUsersResponse{
		Users: pbUsers,
	}, nil
}

func (s *Server) CreateRole(ctx context.Context, req *pb.CreateRoleRequest) (*pb.RoleResponse, error) {
	role, err := s.rbacService.CreateRole(ctx, req.Name, req.Description)

	if err != nil {
		return &pb.RoleResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.RoleResponse{
		Success: true,
		Role: &pb.Role{
			Id:          role.ID,
			Name:        role.Name,
			Description: role.Description,
			CreatedAt:   role.CreatedAt.Format(time.RFC3339),
		},
	}, nil
}

func (s *Server) ListRoles(ctx context.Context, req *pb.ListRolesRequest) (*pb.ListRolesResponse, error) {
	roles, err := s.rbacService.ListRoles(ctx)

	if err != nil {
		return &pb.ListRolesResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	pbRoles := make([]*pb.Role, 0, len(roles))

	for _, role := range roles {
		pbRoles = append(pbRoles, &pb.Role{
			Id:            role.ID,
			Name:          role.Name,
			Description:   role.Description,
			CreatedAt:     role.CreatedAt.Format(time.RFC3339),
			PermissionIds: role.PermissionIDs,
		})
	}

	return &pb.ListRolesResponse{
		Success: true,
		Roles:   pbRoles,
	}, nil
}


func (s *Server) ListPermissions(ctx context.Context, req *pb.ListPermissionsRequest) (*pb.ListPermissionsResponse, error) {
	permissions, err := s.rbacService.ListPermissions(ctx)

	if err != nil {
		return &pb.ListPermissionsResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	pbPermissions := make([]*pb.Permission, 0, len(permissions))

	for _, permission := range permissions {
		pbPermissions = append(pbPermissions, &pb.Permission{
			Id:          permission.ID,
			Name:        permission.Name,
			Description: permission.Description,
			CreatedAt:   permission.CreatedAt.Format(time.RFC3339),
		})
	}

	return &pb.ListPermissionsResponse{
		Success:     true,
		Permissions: pbPermissions,
	}, nil
}

func (s *Server) AssignRoleToUser(ctx context.Context, req *pb.AssignRoleToUserRequest) (*pb.RBACResponse, error) {
	err := s.rbacService.AssignRoleToUser(ctx, req.UserId, req.RoleId)

	if err != nil {
		return &pb.RBACResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.RBACResponse{
		Success: true,
	}, nil
}

func (s *Server) RemoveRoleFromUser(ctx context.Context, req *pb.RemoveRoleFromUserRequest) (*pb.RBACResponse, error) {
	err := s.rbacService.RemoveRoleFromUser(ctx, req.UserId, req.RoleId)

	if err != nil {
		return &pb.RBACResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.RBACResponse{
		Success: true,
	}, nil
}

func (s *Server) AssignPermissionToRole(ctx context.Context, req *pb.AssignPermissionToRoleRequest) (*pb.RBACResponse, error) {
	err := s.rbacService.AssignPermissionToRole(ctx, req.RoleId, req.PermissionId)

	if err != nil {
		return &pb.RBACResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.RBACResponse{
		Success: true,
	}, nil
}

func (s *Server) RemovePermissionFromRole(ctx context.Context, req *pb.RemovePermissionFromRoleRequest) (*pb.RBACResponse, error) {
	err := s.rbacService.RemovePermissionFromRole(ctx, req.RoleId, req.PermissionId)

	if err != nil {
		return &pb.RBACResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.RBACResponse{
		Success: true,
	}, nil
}

func (s *Server) AssignPermissionToUser(ctx context.Context, req *pb.AssignPermissionToUserRequest) (*pb.RBACResponse, error) {
	err := s.rbacService.AssignPermissionToUser(ctx, req.UserId, req.PermissionId)

	if err != nil {
		return &pb.RBACResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.RBACResponse{
		Success: true,
	}, nil
}

func (s *Server) RemovePermissionFromUser(ctx context.Context, req *pb.RemovePermissionFromUserRequest) (*pb.RBACResponse, error) {
	err := s.rbacService.RemovePermissionFromUser(ctx, req.UserId, req.PermissionId)

	if err != nil {
		return &pb.RBACResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.RBACResponse{
		Success: true,
	}, nil
}

func (s *Server) GetUserPermissions(ctx context.Context, req *pb.GetUserPermissionsRequest) (*pb.ListPermissionsResponse, error) {
	permissions, err := s.rbacService.GetUserPermissions(ctx, req.UserId)

	if err != nil {
		return &pb.ListPermissionsResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	pbPermissions := make([]*pb.Permission, 0, len(permissions))

	for _, permission := range permissions {
		pbPermissions = append(pbPermissions, &pb.Permission{
			Id:          permission.ID,
			Name:        permission.Name,
			Description: permission.Description,
			CreatedAt:   permission.CreatedAt.Format(time.RFC3339),
		})
	}

	return &pb.ListPermissionsResponse{
		Success:     true,
		Permissions: pbPermissions,
	}, nil
}