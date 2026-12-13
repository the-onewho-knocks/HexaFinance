package pgx

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/repositories/interfaces"
)

type PortfolioRepositoryPgx struct {
	db *pgxpool.Pool
}

func NewPortfolioRepository(db *pgxpool.Pool) interfaces.PortfolioRepository {
	return &PortfolioRepositoryPgx{db: db}
}

func (r *PortfolioRepositoryPgx) GetDB() *pgxpool.Pool {
	return r.db
}

func (r *PortfolioRepositoryPgx) GetPortfolio(userID uuid.UUID) ([]models.PortfolioItem, error) {
	query := `
		select id ,user_id , stock_symbol , quantity , avg_price , created_at , updated_at
		from portfolio_items where user_id = $1
	`
	ctx := context.Background()
	rows, err := r.db.Query(ctx, query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var res []models.PortfolioItem
	for rows.Next() {
		var p models.PortfolioItem
		err := rows.Scan(&p.ID, &p.UserID, &p.StockSymbol, &p.Quantity, &p.AvgPrice, &p.CreatedAt, &p.UpdatedAt)
		if err != nil {
			return nil, err
		}
		res = append(res, p)
	}
	return res, nil
}

func (r *PortfolioRepositoryPgx) BuyStock(item *models.PortfolioItem) error {
	return buyStock(context.Background(), r.db, item)
}

func buyStock(ctx context.Context, db interface {
	Exec(context.Context, string, ...any) (pgconn.CommandTag, error)
}, item *models.PortfolioItem) error {
	query := `
	insert into portfolio_items (id , user_id , stock_symbol , quantity,avg_price,created_at , updated_at)
	values ($1 , $2 ,$3 ,$4 , $5 , now() , now())
	on conflict (user_id , stock_symbol) do update
	set quantity = portfolio_items.quantity + excluded.quantity ,
	avg_price = (
	case
		when portfolio_items.quantity = 0 then excluded.avg_price
		else(
			(portfolio_items.avg_price * portfolio_items.quantity)
			+ (excluded.avg_price * excluded.quantity)
		) / (portfolio_items.quantity + excluded.quantity)
		end
	),
	updated_at = now()
	`
	id := uuid.New()
	_, err := db.Exec(ctx, query,
		id,
		item.UserID,
		item.StockSymbol,
		item.Quantity,
		item.AvgPrice,
	)

	return err
}

func (r *PortfolioRepositoryPgx) SellStock(userID uuid.UUID, stockSymbol string, quantity int) error {
	ctx := context.Background()

	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if err := sellStock(ctx, tx, userID, stockSymbol, quantity); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func sellStock(ctx context.Context, tx pgx.Tx, userID uuid.UUID, symbol string, quantity int) error {
	var held int
	err := tx.QueryRow(ctx, `SELECT quantity FROM portfolio_items WHERE user_id = $1 AND stock_symbol = $2 FOR UPDATE`, userID, symbol).Scan(&held)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && held < quantity) {
		return errors.New("not enough holdings")
	}
	if err != nil {
		return err
	}
	if held == quantity {
		_, err = tx.Exec(ctx, `DELETE FROM portfolio_items WHERE user_id = $1 AND stock_symbol = $2`, userID, symbol)
	} else {
		_, err = tx.Exec(ctx, `UPDATE portfolio_items SET quantity = quantity - $3, updated_at = now() WHERE user_id = $1 AND stock_symbol = $2`, userID, symbol, quantity)
	}
	return err
}

func (r *PortfolioRepositoryPgx) GetStockHolding(userID uuid.UUID, stockSymbol string) (*models.PortfolioItem, error) {
	query := `
		select id , user_id , stock_symbol , quantity , avg_price , created_at , updated_at
		from portfolio_items
		where
		user_id=$1 and stock_symbol=$2
	`
	ctx := context.Background()

	var it models.PortfolioItem
	err := r.db.QueryRow(ctx, query, userID, stockSymbol).Scan(
		&it.ID,
		&it.UserID,
		&it.StockSymbol,
		&it.Quantity,
		&it.AvgPrice,
		&it.CreatedAt,
		&it.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	return &it, err
}
