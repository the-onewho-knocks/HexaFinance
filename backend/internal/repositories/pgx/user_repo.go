package pgx

import (
	"context"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/repositories/interfaces"
)

type UserRepositoryPgx struct {
	db *pgxpool.Pool
}

func NewUserRepository(db *pgxpool.Pool) interfaces.UserRepository {
	return &UserRepositoryPgx{db: db}
}

func (r *UserRepositoryPgx) GetDB() *pgxpool.Pool {
	return r.db
}

func (r *UserRepositoryPgx) CreateUser(user *models.User) error {
	query := `
		INSERT INTO users (
			id,
			email,
			full_name,
			avatar_url,
			google_id,
			fake_balance,
			is_admin,
			created_at,
			updated_at,
			password_hash
		)
		VALUES ($1,$2,$3,$4,NULLIF($5,''),$6,$7,$8,$9,NULLIF($10,''))
	`

	_, err := r.db.Exec(
		context.Background(),
		query,
		user.ID,
		user.Email,
		user.FullName,
		user.AvatarURL,
		user.GoogleID,
		user.Fake_Balance,
		user.IsAdmin,
		user.CreatedAt,
		user.UpdatedAt,
		user.PasswordHash,
	)

	return err
}

// im a but suspicious here to the id may cause data type conflict
func (r *UserRepositoryPgx) GetUserByID(id uuid.UUID) (*models.User, error) {
	return r.getSingle("id=$1", id)
}

func (r *UserRepositoryPgx) GetUserByEmail(email string) (*models.User, error) {
	return r.getSingle("email=$1", email)
}

func (r *UserRepositoryPgx) UpdateUser(user *models.User) error {
	query := `
		UPDATE users
		SET
			full_name=$1,
			avatar_url=$2,
			updated_at=$3
		WHERE id=$4
	`

	_, err := r.db.Exec(
		context.Background(),
		query,
		user.FullName,
		user.AvatarURL,
		user.UpdatedAt,
		user.ID,
	)

	return err
}

func (r *UserRepositoryPgx) IncrementFakeBalance(userID uuid.UUID, amount float64) error {
	query := `
		update users set fake_balance = fake_balance + $1 where id=$2
	`
	_, err := r.db.Exec(context.Background(), query, amount, userID)
	return err
}

func (r *UserRepositoryPgx) DeductFakeBalance(userID uuid.UUID, amount float64) error {
	query := `
		update users set fake_balance = fake_balance - $1 where id=$2
	`
	_, err := r.db.Exec(context.Background(), query, amount, userID)
	return err
}

func (r *UserRepositoryPgx) getSingle(where string, value any) (*models.User, error) {
	query := `
		select id, email, full_name, COALESCE(avatar_url, ''), COALESCE(google_id, ''), fake_balance,
		       is_admin, created_at, updated_at, COALESCE(password_hash, '')
		from users where
	` + where

	var u models.User

	err := r.db.QueryRow(context.Background(), query, value).Scan(
		&u.ID,
		&u.Email,
		&u.FullName,
		&u.AvatarURL,
		&u.GoogleID,
		&u.Fake_Balance,
		&u.IsAdmin,
		&u.CreatedAt,
		&u.UpdatedAt,
		&u.PasswordHash,
	)

	if err != nil {
		return nil, err
	}

	return &u, nil
}

// func (r *UserRepositoryPgx) GetUserByGoogleID(googleID string) (*models.User, error) {
// 	return r.getSingle("google_id=$1", googleID)
// }
