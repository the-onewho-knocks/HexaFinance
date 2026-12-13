package services

import (
	"context"
	"errors"
	"math"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/repositories/interfaces"
)

var marketSymbol = regexp.MustCompile(`^[A-Z0-9][A-Z0-9.^=-]{0,14}$`)

type TransactionService struct {
	transactionRepo interfaces.TransactionRepository
	marketService   *MarketService
	networthService *NetworthService
}

func NewTransactionService(
	transactionRepo interfaces.TransactionRepository,
	marketService *MarketService,
	networthService *NetworthService,
) *TransactionService {
	return &TransactionService{
		transactionRepo: transactionRepo,
		marketService:   marketService,
		networthService: networthService,
	}
}

func (s *TransactionService) Execute(
	ctx context.Context, userID uuid.UUID, symbol string, qty decimal.Decimal, side models.OrderSide,
) (*models.Transaction, error) {
	symbol = strings.ToUpper(strings.TrimSpace(symbol))
	if !marketSymbol.MatchString(symbol) || (side != models.SideBuy && side != models.SideSell) {
		return nil, errors.New("invalid order")
	}
	if !qty.IsPositive() || !qty.IsInteger() || qty.GreaterThan(decimal.NewFromInt(math.MaxInt32)) {
		return nil, errors.New("quantity must be a positive whole number")
	}

	quote, err := s.marketService.GetPrice(ctx, symbol)
	if err != nil {
		return nil, errors.New("price unavailable")
	}
	priceFloat, err := parsePrice(quote.Body.PrimaryData.LastSalePrice)
	if err != nil || math.IsNaN(priceFloat) || math.IsInf(priceFloat, 0) || priceFloat <= 0 {
		return nil, errors.New("price unavailable")
	}
	price := decimal.NewFromFloat(priceFloat)
	trade := &models.Transaction{
		ID: uuid.New(), User_ID: userID, Symbol: symbol, Side: side,
		Price: price, Quantity: qty, Total: price.Mul(qty).Round(2), CreatedAt: time.Now().UTC(),
	}
	if !trade.Total.IsPositive() {
		return nil, errors.New("order total is below one cent")
	}
	if err := s.transactionRepo.ExecuteTrade(ctx, trade, int(qty.IntPart())); err != nil {
		return nil, err
	}

	updateCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
	go func() {
		defer cancel()
		_, _ = s.networthService.RecalculateNetworth(updateCtx, userID)
	}()
	return trade, nil
}

func (s *TransactionService) GetTransactions(ctx context.Context, userID uuid.UUID) ([]models.Transaction, error) {
	return s.transactionRepo.GetTransaction(userID)
}
