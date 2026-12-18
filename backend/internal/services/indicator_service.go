package services

import (
	"context"
	"fmt"
	"slices"
	"strings"

	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/cache"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/stockapi"
)

type IndicatorService struct {
	cache *cache.IndicatorCache
}

func NewIndicatorService(cache *cache.IndicatorCache) *IndicatorService {
	return &IndicatorService{cache: cache}
}

func (s *IndicatorService) GetSMA(ctx context.Context, symbol, interval string, period, limit int) ([]stockapi.SMAPoint, error) {
	symbol = strings.ToUpper(strings.TrimSpace(symbol))
	if err := validateIndicator(symbol, period, limit); err != nil {
		return nil, err
	}
	key := fmt.Sprintf("sma:yahoo:%s:%s:%d:%d", symbol, interval, period, limit)
	var points []stockapi.SMAPoint
	if ok, _ := s.cache.Get(ctx, key, &points); ok {
		return points, nil
	}
	bars, err := stockapi.YahooIndicatorBars(ctx, symbol, interval)
	if err != nil {
		return nil, err
	}
	points = smaPoints(bars, period)
	if len(points) == 0 {
		return nil, fmt.Errorf("not enough closing prices for SMA")
	}
	slices.Reverse(points)
	points = points[:min(limit, len(points))]
	_ = s.cache.Set(ctx, key, points)
	return points, nil
}

func (s *IndicatorService) GetRSI(ctx context.Context, symbol, interval string, period, limit int) ([]stockapi.RSIPoint, error) {
	symbol = strings.ToUpper(strings.TrimSpace(symbol))
	if err := validateIndicator(symbol, period, limit); err != nil {
		return nil, err
	}
	key := fmt.Sprintf("rsi:yahoo:%s:%s:%d:%d", symbol, interval, period, limit)
	var points []stockapi.RSIPoint
	if ok, _ := s.cache.Get(ctx, key, &points); ok {
		return points, nil
	}
	bars, err := stockapi.YahooIndicatorBars(ctx, symbol, interval)
	if err != nil {
		return nil, err
	}
	points = rsiPoints(bars, period)
	if len(points) == 0 {
		return nil, fmt.Errorf("not enough closing prices for RSI")
	}
	slices.Reverse(points)
	points = points[:min(limit, len(points))]
	_ = s.cache.Set(ctx, key, points)
	return points, nil
}

func validateIndicator(symbol string, period, limit int) error {
	if !marketSymbol.MatchString(symbol) || period < 1 || period > 1000 || limit < 1 || limit > 1000 {
		return fmt.Errorf("invalid indicator symbol, period, or limit")
	}
	return nil
}

func smaPoints(bars []stockapi.PriceBar, period int) []stockapi.SMAPoint {
	var points []stockapi.SMAPoint
	var total float64
	for i, bar := range bars {
		total += bar.Close
		if i >= period {
			total -= bars[i-period].Close
		}
		if i+1 >= period {
			points = append(points, stockapi.SMAPoint{Timestamp: bar.Timestamp, SMA: total / float64(period)})
		}
	}
	return points
}

func rsiPoints(bars []stockapi.PriceBar, period int) []stockapi.RSIPoint {
	if len(bars) <= period {
		return nil
	}
	var gain, loss float64
	for i := 1; i <= period; i++ {
		change := bars[i].Close - bars[i-1].Close
		gain += max(change, 0)
		loss += max(-change, 0)
	}
	window := float64(period)
	gain /= window
	loss /= window
	points := make([]stockapi.RSIPoint, 0, len(bars)-period)
	for i := period; i < len(bars); i++ {
		if i > period {
			change := bars[i].Close - bars[i-1].Close
			gain = (gain*(window-1) + max(change, 0)) / window
			loss = (loss*(window-1) + max(-change, 0)) / window
		}
		value := 50.0
		if gain+loss > 0 {
			value = 100 * gain / (gain + loss)
		}
		points = append(points, stockapi.RSIPoint{Timestamp: bars[i].Timestamp, RSI: value})
	}
	return points
}
