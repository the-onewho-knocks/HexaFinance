package services

import (
	"context"
	"math"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/cache"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/repositories/interfaces"
)

type PortfolioService struct {
	protfolioRepo interfaces.PortfolioRepository
	stockCache    *cache.StockCache
}

func NewPortfolioService(
	protfolioRepo interfaces.PortfolioRepository,
	stockCache *cache.StockCache,
) *PortfolioService {
	return &PortfolioService{
		protfolioRepo: protfolioRepo,
		stockCache:    stockCache,
	}
}

// this is for listing just uses the code in the pgx portfolioRepo
func (s *PortfolioService) GetPortfolio(
	ctx context.Context,
	userID uuid.UUID) ([]models.PortfolioItem, error) {
	return s.protfolioRepo.GetPortfolio(userID)
}

//aggregation function
//getPortfolioMetrics calculates market value and invested amount

func (s *PortfolioService) GetPortfolioMetrics(
	ctx context.Context,
	userID uuid.UUID,
) (portfolioValue decimal.Decimal, totalInvested decimal.Decimal, err error) {
	portfolioValue, totalInvested, _, err = s.portfolioMetrics(userID)
	return
}

func (s *PortfolioService) portfolioMetrics(userID uuid.UUID) (
	portfolioValue decimal.Decimal, totalInvested decimal.Decimal, complete bool, err error,
) {
	items, err := s.protfolioRepo.GetPortfolio(userID)
	if err != nil {
		return decimal.Zero, decimal.Zero, false, err
	}

	complete = true
	for _, item := range items {
		qty := decimal.NewFromInt(int64(item.Quantity))
		totalInvested = totalInvested.Add(qty.Mul(decimal.NewFromFloat(item.AvgPrice)))
		price, err := s.stockCache.GetPrice(item.StockSymbol)
		if err != nil || !(price > 0) || math.IsInf(price, 0) {
			complete = false
			continue
		}
		portfolioValue = portfolioValue.Add(qty.Mul(decimal.NewFromFloat(price)))
	}
	return portfolioValue, totalInvested, complete, nil
}

func (s *PortfolioService) BuyStock(
	ctx context.Context,
	item *models.PortfolioItem,
) error {
	return s.protfolioRepo.BuyStock(item)
}

func (s *PortfolioService) SellStock(
	ctx context.Context,
	userID uuid.UUID,
	stockSymbol string,
	quantity int,
) error {
	return s.protfolioRepo.SellStock(userID, stockSymbol, quantity)
}
