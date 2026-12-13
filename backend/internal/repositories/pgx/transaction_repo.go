package pgx

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/repositories/interfaces"
)

type TransactionRepositoryPgx struct {
	db *pgxpool.Pool
}

func NewTransactionRepository(db *pgxpool.Pool) interfaces.TransactionRepository {
	return &TransactionRepositoryPgx{db: db}
}

func (r *TransactionRepositoryPgx) GetDB() *pgxpool.Pool {
	return r.db
}

func (r *TransactionRepositoryPgx) ExecuteTrade(ctx context.Context, trade *models.Transaction, quantity int) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(context.WithoutCancel(ctx)) }()

	// Lock the user row before changing their holdings, for both buys and sells.
	delta := trade.Total
	if trade.Side == models.SideBuy {
		delta = delta.Neg()
	}
	result, err := tx.Exec(ctx, `UPDATE users SET fake_balance = fake_balance + $1::numeric
		WHERE id = $2 AND ($1::numeric >= 0 OR fake_balance + $1::numeric >= 0)`, delta, trade.User_ID)
	if err != nil {
		return err
	}
	if result.RowsAffected() != 1 {
		return errors.New("insufficient balance or invalid account")
	}

	if trade.Side == models.SideBuy {
		err = buyStock(ctx, tx, &models.PortfolioItem{
			UserID: trade.User_ID, StockSymbol: trade.Symbol, Quantity: quantity, AvgPrice: trade.Price.InexactFloat64(),
		})
	} else {
		err = sellStock(ctx, tx, trade.User_ID, trade.Symbol, quantity)
	}
	if err != nil {
		return err
	}

	_, err = tx.Exec(ctx, `INSERT INTO transactions (id, user_id, symbol, side, price, quantity, total, created_at)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
		trade.ID, trade.User_ID, trade.Symbol, trade.Side, trade.Price, trade.Quantity, trade.Total, trade.CreatedAt)
	if err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (r *TransactionRepositoryPgx) GetTransaction(userID uuid.UUID) ([]models.Transaction, error) {
	ctx := context.Background()

	query := `
		select id , user_id , symbol , side , price , quantity , total , created_at
		from transactions
	 	where
		user_id = $1 order by created_at desc
	`
	rows, err := r.db.Query(ctx, query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	res := []models.Transaction{}
	for rows.Next() {
		var t models.Transaction
		if err := rows.Scan(&t.ID, &t.User_ID, &t.Symbol, &t.Side, &t.Price, &t.Quantity, &t.Total, &t.CreatedAt); err != nil {
			return nil, err
		}
		res = append(res, t)
	}

	return res, rows.Err()

}
