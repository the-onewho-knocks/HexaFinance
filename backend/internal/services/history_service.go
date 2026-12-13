package services

import (
	"context"
	"strings"
	"time"

	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/cache"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/stockapi"
)

type HistoryService struct {
	api   stockapi.RapidApiClient
	cache *cache.HistoryCache
}

func NewHistoryService(
	api stockapi.RapidApiClient,
	cache *cache.HistoryCache,
) *HistoryService {
	return &HistoryService{
		api:   api,
		cache: cache,
	}
}

func (s *HistoryService) GetHistoricalPrices(
	ctx context.Context,
	stock string,
	period string,
) ([]stockapi.HistoricalPrice, error) {

	// 1. Check cache
	if data, ok := s.cache.GetHistory(ctx, stock, period); ok {
		return data, nil
	}

	var data []stockapi.HistoricalPrice
	var err error
	symbol := strings.ToUpper(strings.TrimSpace(stock))
	if marketSymbol.MatchString(symbol) {
		switch period {
		case "max":
			data, err = stockapi.FullHistory(ctx, symbol)
			if err != nil {
				return nil, err
			}
		case "1m", "3m", "6m", "1y":
			months := map[string]int{"1m": 1, "3m": 3, "6m": 6, "1y": 12}
			data, err = stockapi.NasdaqHistory(ctx, symbol, time.Now().AddDate(0, -months[period], 0))
		}
	}
	if len(data) == 0 {
		original, originalErr := s.api.GetHistoricalPrices(stock, period)
		if originalErr == nil {
			data, err = original, nil
		} else if err == nil {
			err = originalErr
		}
	}
	if err != nil {
		return nil, err
	}

	//3. Store in cache (fire-and-forget)
	_ = s.cache.SetHistory(ctx, stock, period, data)

	return data, nil
}

func (s *HistoryService) GetHistoricalStats(
	stock string,
	stats string,
) (stockapi.HistoricalStats, error) {

	ctx := context.Background()

	// Cache first
	if data, ok := s.cache.GetHistoryStats(ctx, stock, stats); ok {
		return data, nil
	}

	// API call
	data, err := s.api.GetHistoricalStats(stock, stats)
	if err != nil {
		return nil, err
	}

	// Cache result
	_ = s.cache.SetHistoryStats(ctx, stock, stats, data)

	return data, nil
}
