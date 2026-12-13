package services

import (
	"context"
	"math"
	"strconv"
	"strings"

	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/cache"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/stockapi"
)

type HeatmapService struct {
	client *stockapi.RapidApiClient
	cache  *cache.HeatmapCache
}

func NewHeatmapService(
	client *stockapi.RapidApiClient,
	cache *cache.HeatmapCache,
) *HeatmapService {
	return &HeatmapService{client: client, cache: cache}
}

func heatmapNumber(value string) (float64, bool) {
	clean := strings.NewReplacer("$", "", ",", "", "%", "", "−", "-").Replace(strings.TrimSpace(value))
	number, err := strconv.ParseFloat(clean, 64)
	return number, err == nil && !math.IsNaN(number) && !math.IsInf(number, 0)
}

func (s *HeatmapService) GetMarketHeatmap(ctx context.Context, page int) ([]models.HeatmapBlock, error) {
	var cached []models.HeatmapBlock
	if ok, _ := s.cache.Get(ctx, page, &cached); ok && len(cached) > 0 && cached[0].Source != "" {
		return cached, nil
	}

	var heatmap []models.HeatmapBlock
	if response, err := s.client.GetMarketTickersRaw(page); err == nil {
		heatmap = heatmapBlocks(response.Body, "Configured market provider")
	}
	if len(heatmap) == 0 {
		tickers, err := stockapi.NasdaqMarketTickers(ctx, page)
		if err != nil {
			return nil, err
		}
		heatmap = heatmapBlocks(tickers, "Nasdaq")
	}

	_ = s.cache.Set(ctx, page, heatmap)
	return heatmap, nil
}

func heatmapBlocks(tickers []models.MarketTicker, source string) []models.HeatmapBlock {
	blocks := make([]models.HeatmapBlock, 0, len(tickers))
	seen := make(map[string]bool)
	for _, ticker := range tickers {
		change, valid := heatmapNumber(ticker.PctChange)
		symbol := strings.TrimSpace(ticker.Symbol)
		if !valid || symbol == "" || seen[symbol] {
			continue
		}
		seen[symbol] = true
		value, hasCap := heatmapNumber(ticker.MarketCap)
		if !hasCap || value < 0 {
			value = 0
		}
		blocks = append(blocks, models.HeatmapBlock{
			Symbol: symbol, Name: ticker.Name, Value: value,
			ChangePct: change, Color: heatmapColor(change), Source: source,
		})
	}
	return blocks
}

func heatmapColor(change float64) string {
	switch {
	case change >= 3:
		return "#006400" // dark green
	case change >= 1:
		return "#00a000" // green
	case change > 0:
		return "#7CFC00" // light green
	case change == 0:
		return "#808080" // grey
	case change > -1:
		return "#FF7F7F" // light red
	case change > -3:
		return "#ff0000" // red
	default:
		return "#8B0000" // dark red
	}
}
