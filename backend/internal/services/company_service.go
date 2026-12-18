package services

import (
	"context"

	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/stockapi"
)

type IndianStockService struct{}

func NewIndianStockService() *IndianStockService {
	return &IndianStockService{}
}

func (s *IndianStockService) GetStockByName(ctx context.Context, name string) (*stockapi.QuoteResponse, error) {
	return stockapi.YahooIndianStock(ctx, name)
}
