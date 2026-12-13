package pgx

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/shopspring/decimal"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
)

const priceAlertColumns = "id, symbol, direction, threshold, created_at, triggered_at, triggered_price"

var ErrPriceAlertLimit = errors.New("an account can store up to 25 price alerts")

type PriceAlertRepository struct {
	db *pgxpool.Pool
}

func NewPriceAlertRepository(db *pgxpool.Pool) *PriceAlertRepository {
	return &PriceAlertRepository{db: db}
}

func (r *PriceAlertRepository) List(ctx context.Context, userID uuid.UUID) ([]models.PriceAlert, error) {
	rows, err := r.db.Query(ctx, "SELECT "+priceAlertColumns+" FROM price_alerts WHERE user_id = $1 ORDER BY created_at DESC", userID)
	if err != nil {
		return nil, err
	}
	alerts, err := pgx.CollectRows(rows, pgx.RowToStructByPos[models.PriceAlert])
	if alerts == nil && err == nil {
		alerts = []models.PriceAlert{}
	}
	return alerts, err
}

func (r *PriceAlertRepository) Create(ctx context.Context, userID uuid.UUID, alert *models.PriceAlert) error {
	alert.ID = uuid.New()
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		// Serialize creations for the same account so simultaneous requests honor the limit.
		if _, err := tx.Exec(ctx, "SELECT id FROM users WHERE id = $1 FOR UPDATE", userID); err != nil {
			return err
		}
		var count int
		if err := tx.QueryRow(ctx, "SELECT count(*) FROM price_alerts WHERE user_id = $1", userID).Scan(&count); err != nil {
			return err
		}
		if count >= 25 {
			return ErrPriceAlertLimit
		}
		return tx.QueryRow(ctx, `INSERT INTO price_alerts (id, user_id, symbol, direction, threshold)
			VALUES ($1,$2,$3,$4,$5) RETURNING created_at`, alert.ID, userID, alert.Symbol, alert.Direction, alert.Threshold).Scan(&alert.CreatedAt)
	})
}

func (r *PriceAlertRepository) Delete(ctx context.Context, userID, alertID uuid.UUID) error {
	_, err := r.db.Exec(ctx, "DELETE FROM price_alerts WHERE user_id = $1 AND id = $2", userID, alertID)
	return err
}

func (r *PriceAlertRepository) Trigger(ctx context.Context, userID uuid.UUID, alert *models.PriceAlert, price decimal.Decimal) (bool, error) {
	err := r.db.QueryRow(ctx, `UPDATE price_alerts SET triggered_at = now(), triggered_price = $3
		WHERE user_id = $1 AND id = $2 AND triggered_at IS NULL RETURNING triggered_at, triggered_price`,
		userID, alert.ID, price).Scan(&alert.TriggeredAt, &alert.TriggeredPrice)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	return err == nil, err
}
