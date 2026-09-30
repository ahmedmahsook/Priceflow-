package repository

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/auth-service/internal/model"
)

type RBACRepository struct {
	db Querier
}

func NewRBACRepository(db Querier) *RBACRepository {
	return &RBACRepository{db: db}
}

func (r *RBACRepository) CreateRole(ctx context.Context, role *model.Role) error {
	query := `
		INSERT INTO roles (id, name, description, created_at)
		VALUES ($1, $2, $3, $4)
	`

	_, err := r.db.Exec(ctx, query, role.ID, role.Name, role.Description, role.CreatedAt)

	return err
}

func (r *RBACRepository) GetRoleByID(ctx context.Context, roleID string) (*model.Role, error) {
	query := `
		SELECT id, name, description, created_at
		FROM roles
		WHERE id = $1
	`

	row := r.db.QueryRow(ctx, query, roleID)

	role := &model.Role{}

	if err := row.Scan(
		&role.ID,
		&role.Name,
		&role.Description,
		&role.CreatedAt,
	); err != nil {
		return nil, err
	}

	return role, nil
}

func (r *RBACRepository) ListRoles(ctx context.Context) ([]*model.Role, error) {
	query := `
		SELECT
			r.id,
			r.name,
			r.description,
			r.created_at,
			COALESCE(
				ARRAY_AGG(rp.permission_id) FILTER (WHERE rp.permission_id IS NOT NULL),
				'{}'
			) AS permission_ids
		FROM roles r
		LEFT JOIN role_permissions rp
			ON rp.role_id = r.id
		GROUP BY r.id, r.name, r.description, r.created_at
		ORDER BY r.name ASC
	`

	rows, err := r.db.Query(ctx, query)
	if err != nil {
		return nil, err
	}

	defer rows.Close()

	var roles []*model.Role

	for rows.Next() {
		role := &model.Role{}

		if err := rows.Scan(
			&role.ID,
			&role.Name,
			&role.Description,
			&role.CreatedAt,
			&role.PermissionIDs,
		); err != nil {
			return nil, err
		}

		roles = append(roles, role)
	}

	return roles, rows.Err()
}

func (r *RBACRepository) GetPermissionByID(ctx context.Context, permissionID string) (*model.Permission, error) {
	query := `
		SELECT id, name, description, created_at
		FROM permissions
		WHERE id = $1
	`

	row := r.db.QueryRow(ctx, query, permissionID)

	permission := &model.Permission{}

	if err := row.Scan(
		&permission.ID,
		&permission.Name,
		&permission.Description,
		&permission.CreatedAt,
	); err != nil {
		return nil, err
	}

	return permission, nil
}

func (r *RBACRepository) ListPermissions(ctx context.Context) ([]*model.Permission, error) {
	query := `
		SELECT id, name, description, created_at
		FROM permissions
		ORDER BY name ASC
	`

	rows, err := r.db.Query(ctx, query)
	if err != nil {
		return nil, err
	}

	defer rows.Close()

	var permissions []*model.Permission

	for rows.Next() {
		permission := &model.Permission{}

		if err := rows.Scan(
			&permission.ID,
			&permission.Name,
			&permission.Description,
			&permission.CreatedAt,
		); err != nil {
			return nil, err
		}

		permissions = append(permissions, permission)
	}

	return permissions, rows.Err()
}
func (r *RBACRepository) AssignRoleToUser(ctx context.Context, userID, roleID string) error {
	query := `
		INSERT INTO user_roles (user_id, role_id)
		VALUES ($1, $2)
		ON CONFLICT (user_id, role_id) DO NOTHING
	`

	_, err := r.db.Exec(ctx, query, userID, roleID)

	return err
}

func (r *RBACRepository) RemoveRoleFromUser(ctx context.Context, userID, roleID string) error {
	query := `
		DELETE FROM user_roles
		WHERE user_id = $1
		  AND role_id = $2
	`

	_, err := r.db.Exec(ctx, query, userID, roleID)

	return err
}

func (r *RBACRepository) AssignPermissionToRole(ctx context.Context, roleID, permissionID string) error {
	query := `
		INSERT INTO role_permissions (role_id, permission_id)
		VALUES ($1, $2)
		ON CONFLICT (role_id, permission_id) DO NOTHING
	`

	_, err := r.db.Exec(ctx, query, roleID, permissionID)

	return err
}

func (r *RBACRepository) RemovePermissionFromRole(ctx context.Context, roleID, permissionID string) error {
	query := `
		DELETE FROM role_permissions
		WHERE role_id = $1
		  AND permission_id = $2
	`

	_, err := r.db.Exec(ctx, query, roleID, permissionID)

	return err
}

func (r *RBACRepository) AssignPermissionToUser(ctx context.Context, userID, permissionID string) error {
	query := `
		INSERT INTO user_permissions (user_id, permission_id)
		VALUES ($1, $2)
		ON CONFLICT (user_id, permission_id) DO NOTHING
	`

	_, err := r.db.Exec(ctx, query, userID, permissionID)

	return err
}

func (r *RBACRepository) RemovePermissionFromUser(ctx context.Context, userID, permissionID string) error {
	query := `
		DELETE FROM user_permissions
		WHERE user_id = $1
		  AND permission_id = $2
	`

	_, err := r.db.Exec(ctx, query, userID, permissionID)

	return err
}
func (r *RBACRepository) GetUserPermissions(ctx context.Context, userID string) ([]*model.Permission, error) {
	query := `
		SELECT DISTINCT p.id, p.name, p.description, p.created_at
		FROM permissions p
		LEFT JOIN role_permissions rp ON rp.permission_id = p.id
		LEFT JOIN user_roles ur ON ur.role_id = rp.role_id
		LEFT JOIN user_permissions up ON up.permission_id = p.id
		WHERE ur.user_id = $1
		   OR up.user_id = $1
		ORDER BY p.name ASC
	`

	rows, err := r.db.Query(ctx, query, userID)
	if err != nil {
		return nil, err
	}

	defer rows.Close()

	var permissions []*model.Permission

	for rows.Next() {
		permission := &model.Permission{}

		if err := rows.Scan(
			&permission.ID,
			&permission.Name,
			&permission.Description,
			&permission.CreatedAt,
		); err != nil {
			return nil, err
		}

		permissions = append(permissions, permission)
	}

	return permissions, rows.Err()
}