package service

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"

	"github.com/ahmedmahsook/priceflow/services/auth-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/auth-service/internal/repository"
)

type RBACService struct {
	repo *repository.RBACRepository
}

func NewRBACService(repo *repository.RBACRepository) *RBACService {
	return &RBACService{
		repo: repo,
	}
}

func (s *RBACService) CreateRole(ctx context.Context, name, description string) (*model.Role, error) {
	if name == "" {
		return nil, fmt.Errorf("role name is required")
	}

	role := &model.Role{
		ID:          uuid.NewString(),
		Name:        name,
		Description: description,
		CreatedAt:   time.Now(),
	}

	if err := s.repo.CreateRole(ctx, role); err != nil {
		return nil, err
	}

	return role, nil
}

func (s *RBACService) GetRole(ctx context.Context, roleID string) (*model.Role, error) {
	if roleID == "" {
		return nil, fmt.Errorf("role id is required")
	}

	return s.repo.GetRoleByID(ctx, roleID)
}

func (s *RBACService) ListRoles(ctx context.Context) ([]*model.Role, error) {
	return s.repo.ListRoles(ctx)
}



func (s *RBACService) GetPermission(ctx context.Context, permissionID string) (*model.Permission, error) {
	if permissionID == "" {
		return nil, fmt.Errorf("permission id is required")
	}

	return s.repo.GetPermissionByID(ctx, permissionID)
}

func (s *RBACService) ListPermissions(ctx context.Context) ([]*model.Permission, error) {
	return s.repo.ListPermissions(ctx)
}

func (s *RBACService) AssignRoleToUser(ctx context.Context, userID, roleID string) error {
	if userID == "" {
		return fmt.Errorf("user id is required")
	}

	if roleID == "" {
		return fmt.Errorf("role id is required")
	}

	return s.repo.AssignRoleToUser(ctx, userID, roleID)
}

func (s *RBACService) RemoveRoleFromUser(ctx context.Context, userID, roleID string) error {
	if userID == "" {
		return fmt.Errorf("user id is required")
	}

	if roleID == "" {
		return fmt.Errorf("role id is required")
	}

	return s.repo.RemoveRoleFromUser(ctx, userID, roleID)
}

func (s *RBACService) AssignPermissionToRole(ctx context.Context, roleID, permissionID string) error {
	if roleID == "" {
		return fmt.Errorf("role id is required")
	}

	if permissionID == "" {
		return fmt.Errorf("permission id is required")
	}

	return s.repo.AssignPermissionToRole(ctx, roleID, permissionID)
}

func (s *RBACService) RemovePermissionFromRole(ctx context.Context, roleID, permissionID string) error {
	if roleID == "" {
		return fmt.Errorf("role id is required")
	}

	if permissionID == "" {
		return fmt.Errorf("permission id is required")
	}

	return s.repo.RemovePermissionFromRole(ctx, roleID, permissionID)
}

func (s *RBACService) AssignPermissionToUser(ctx context.Context, userID, permissionID string) error {
	if userID == "" {
		return fmt.Errorf("user id is required")
	}

	if permissionID == "" {
		return fmt.Errorf("permission id is required")
	}

	return s.repo.AssignPermissionToUser(ctx, userID, permissionID)
}

func (s *RBACService) RemovePermissionFromUser(ctx context.Context, userID, permissionID string) error {
	if userID == "" {
		return fmt.Errorf("user id is required")
	}

	if permissionID == "" {
		return fmt.Errorf("permission id is required")
	}

	return s.repo.RemovePermissionFromUser(ctx, userID, permissionID)
}

func (s *RBACService) GetUserPermissions(ctx context.Context, userID string) ([]*model.Permission, error) {
	if userID == "" {
		return nil, fmt.Errorf("user id is required")
	}

	return s.repo.GetUserPermissions(ctx, userID)
}