package pgx_test

import (
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/shopspring/decimal"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/repositories/pgx"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/services"
)

func TestAccountAndTradePersistence(t *testing.T) {
	dsn := os.Getenv("HEXAFINANCE_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set HEXAFINANCE_TEST_DATABASE_URL to a disposable PostgreSQL database")
	}

	ctx := context.Background()
	setup, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer setup.Close()
	schema := "test_" + uuid.New().String()[:8]
	if _, err = setup.Exec(ctx, "CREATE SCHEMA "+schema); err != nil {
		t.Fatal(err)
	}
	defer setup.Exec(ctx, "DROP SCHEMA "+schema+" CASCADE")

	conf, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		t.Fatal(err)
	}
	conf.ConnConfig.RuntimeParams["search_path"] = schema
	db, err := pgxpool.NewWithConfig(ctx, conf)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()

	for _, name := range []string{"000_core.sql", "001_password_auth.sql", "002_price_alerts.sql"} {
		content, err := os.ReadFile(filepath.Join("..", "..", "..", "migrations", name))
		if err != nil {
			t.Fatal(err)
		}
		if _, err = db.Exec(ctx, string(content)); err != nil {
			t.Fatal(err)
		}
	}

	users := pgx.NewUserRepository(db)
	auth := services.NewAuthService(services.NewUserService(users))
	user, err := auth.Register(ctx, "example@example.com", "Example", "valid-password")
	if err != nil {
		t.Fatal(err)
	}
	second, err := auth.Register(ctx, "second@example.com", "Second", "valid-password")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := auth.Login(ctx, user.Email, "wrong-password"); err == nil {
		t.Fatal("incorrect password was accepted")
	}
	if _, err := auth.Login(ctx, user.Email, "valid-password"); err != nil {
		t.Fatal(err)
	}

	trades := pgx.NewTransactionRepository(db)
	order := &models.Transaction{
		ID: uuid.New(), User_ID: user.ID, Symbol: "AAPL", Side: models.SideBuy,
		Price: decimal.RequireFromString("100.53"), Quantity: decimal.NewFromInt(2), Total: decimal.RequireFromString("201.06"), CreatedAt: time.Now(),
	}
	if err := trades.ExecuteTrade(ctx, order, 2); err != nil {
		t.Fatal(err)
	}
	// A reused fill ID fails the insert after the cash and portfolio updates.
	if err := trades.ExecuteTrade(ctx, order, 2); err == nil {
		t.Fatal("duplicate fill was accepted")
	}
	holding, err := pgx.NewPortfolioRepository(db).GetStockHolding(user.ID, order.Symbol)
	if err != nil || holding.Quantity != 2 {
		t.Fatalf("holding changed after rejected trade: %+v, %v", holding, err)
	}
	saved, err := users.GetUserByID(user.ID)
	if err != nil || saved.Fake_Balance != 9798.94 {
		t.Fatalf("balance changed after rejected trade: %+v, %v", saved, err)
	}
	history, err := trades.GetTransaction(user.ID)
	if err != nil || len(history) != 1 || history[0].ID != order.ID {
		t.Fatalf("unexpected fill history: %+v, %v", history, err)
	}

	sale := *order
	sale.ID = uuid.New()
	sale.Side = models.SideSell
	if err := trades.ExecuteTrade(ctx, &sale, 2); err != nil {
		t.Fatal(err)
	}
	saved, err = users.GetUserByID(user.ID)
	if err != nil || saved.Fake_Balance != services.InitialFakeBalance {
		t.Fatalf("sale did not restore the expected balance: %+v, %v", saved, err)
	}

	alerts := pgx.NewPriceAlertRepository(db)
	alert := models.PriceAlert{Symbol: "AAPL", Direction: "above", Threshold: decimal.RequireFromString("100.53")}
	if err := alerts.Create(ctx, user.ID, &alert); err != nil {
		t.Fatal(err)
	}
	if !alert.Matches(alert.Threshold) || alert.Matches(alert.Threshold.Sub(decimal.RequireFromString("0.01"))) {
		t.Fatal("incorrect threshold comparison")
	}
	if fired, err := alerts.Trigger(ctx, second.ID, &alert, alert.Threshold); err != nil || fired {
		t.Fatalf("another account triggered an alert: %v, %v", fired, err)
	}
	for i := 0; i < 2; i++ {
		fired, err := alerts.Trigger(ctx, user.ID, &alert, alert.Threshold)
		if err != nil || fired != (i == 0) {
			t.Fatalf("trigger %d returned %v, %v", i, fired, err)
		}
	}
	stored, err := alerts.List(ctx, user.ID)
	if err != nil || len(stored) != 1 || stored[0].TriggeredPrice == nil || !stored[0].TriggeredPrice.Equal(alert.Threshold) {
		t.Fatalf("unexpected saved alert: %+v, %v", stored, err)
	}
	if err := alerts.Delete(ctx, user.ID, alert.ID); err != nil {
		t.Fatal(err)
	}
	stored, err = alerts.List(ctx, user.ID)
	if err != nil || len(stored) != 0 {
		t.Fatalf("deleted alert still present: %+v, %v", stored, err)
	}
}
