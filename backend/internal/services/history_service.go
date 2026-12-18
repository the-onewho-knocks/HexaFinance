package services

import (
	"context"
	"fmt"
	"strings"

	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/cache"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/stockapi"
)

type HistoryService struct {
	api   stockapi.RapidApiClient
	cache *cache.HistoryCache
}

func NewHistoryService(api stockapi.RapidApiClient, cache *cache.HistoryCache) *HistoryService {
	return &HistoryService{api: api, cache: cache}
}

func (s *HistoryService) GetHistoricalPrices(ctx context.Context, stock, period string) ([]stockapi.HistoricalPrice, error) {
	symbol := strings.ToUpper(strings.TrimSpace(stock))
	if !marketSymbol.MatchString(symbol) {
		return nil, fmt.Errorf("invalid market symbol")
	}
	period = strings.ToLower(strings.TrimSpace(period))
	if data, ok := s.cache.GetHistory(ctx, symbol, period); ok && len(data) > 0 {
		return data, nil
	}

	rangeName := period
	switch period {
	case "1m", "3m", "6m":
		rangeName += "o"
	case "1d", "5d", "1mo", "3mo", "6mo", "1y", "2y", "5y", "10y", "ytd", "max":
	default:
		return s.api.GetHistoricalPrices(symbol, period)
	}

	data, err := stockapi.YahooHistory(ctx, symbol, rangeName)
	if err != nil {
		return nil, err
	}
	_ = s.cache.SetHistory(ctx, symbol, period, data)
	return data, nil
}

func (s *HistoryService) GetHistoricalStats(ctx context.Context, stock, stats string) (stockapi.HistoricalStats, error) {
	symbol := strings.ToUpper(strings.TrimSpace(stock))
	if !marketSymbol.MatchString(symbol) {
		return nil, fmt.Errorf("invalid market symbol")
	}
	stats = strings.ToLower(strings.TrimSpace(stats))
	if data, ok := s.cache.GetHistoryStats(ctx, symbol, stats); ok {
		return data, nil
	}

	var data stockapi.HistoricalStats
	var err error
	switch stats {
	case "dividends", "splits", "quarter_results":
		data, err = stockapi.YahooHistoricalStats(ctx, symbol, stats)
	default:
		data, err = s.api.GetHistoricalStats(symbol, stats)
	}
	if err != nil {
		return nil, err
	}
	_ = s.cache.SetHistoryStats(ctx, symbol, stats, data)
	return data, nil
}
