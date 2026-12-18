package services

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/cache"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/stockapi"
)

type MarketService struct {
	client     *http.Client
	apiKey     string
	cache      *cache.MarketCache
	stockCache *cache.StockCache
}

func NewMarketService(
	apiKey string,
	cache *cache.MarketCache,
	stockCache *cache.StockCache,
) *MarketService {
	return &MarketService{
		client:     &http.Client{Timeout: 5 * time.Second},
		apiKey:     apiKey,
		cache:      cache,
		stockCache: stockCache,
	}
}

func parsePrice(s string) (float64, error) {
	s = strings.ReplaceAll(s, "$", "")
	s = strings.ReplaceAll(s, ",", "")
	s = strings.TrimSpace(s)
	return strconv.ParseFloat(s, 64)
}

func parseChange(s string) float64 {
	s = strings.ReplaceAll(s, "%", "")
	s = strings.ReplaceAll(s, "+", "")
	s = strings.TrimSpace(s)
	val, _ := strconv.ParseFloat(s, 64)
	return val
}

func (s *MarketService) GetPrice(ctx context.Context, symbol string) (*stockapi.QuoteResponse, error) {
	symbol = strings.ToUpper(strings.TrimSpace(symbol))
	if !marketSymbol.MatchString(symbol) {
		return nil, fmt.Errorf("invalid market symbol")
	}
	if quote, ok := s.cache.GetPrice(ctx, symbol); ok && usableQuote(quote) {
		return quote, nil
	}

	quote, err := s.fetchPrice(ctx, symbol)
	if err != nil {
		return nil, err
	}
	price, _ := parsePrice(quote.Body.PrimaryData.LastSalePrice)
	_ = s.stockCache.SetStockData(symbol, price, parseChange(quote.Body.PrimaryData.NetChange))
	s.cache.SetPrice(ctx, symbol, quote)
	return quote, nil
}

func (s *MarketService) fetchPrice(ctx context.Context, symbol string) (*stockapi.QuoteResponse, error) {
	var quote *stockapi.QuoteResponse
	if s.apiKey != "" {
		quote, _ = s.rapidQuote(ctx, symbol, "STOCKS")
		if !usableQuote(quote) {
			quote, _ = s.rapidQuote(ctx, symbol, "ETF")
		}
	}
	if !usableQuote(quote) {
		quote, _ = stockapi.YahooQuote(ctx, symbol)
	}
	if !usableQuote(quote) {
		quote, _ = stockapi.NasdaqQuote(ctx, symbol)
	}
	if !usableQuote(quote) {
		return nil, fmt.Errorf("quote unavailable for %s", symbol)
	}
	return quote, nil
}

func usableQuote(quote *stockapi.QuoteResponse) bool {
	if quote == nil {
		return false
	}
	price, err := parsePrice(quote.Body.PrimaryData.LastSalePrice)
	return err == nil && price > 0 && !math.IsInf(price, 0)
}

func (s *MarketService) rapidQuote(ctx context.Context, symbol, assetType string) (*stockapi.QuoteResponse, error) {
	endpoint := "https://yahoo-finance15.p.rapidapi.com/api/v1/markets/quote?ticker=" + url.QueryEscape(symbol) + "&type=" + url.QueryEscape(assetType)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("x-rapidapi-host", "yahoo-finance15.p.rapidapi.com")
	req.Header.Set("x-rapidapi-key", s.apiKey)

	resp, err := s.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("quote provider returned status %d", resp.StatusCode)
	}

	var quote stockapi.QuoteResponse
	if err := json.NewDecoder(resp.Body).Decode(&quote); err != nil {
		return nil, err
	}
	return &quote, nil
}

func (s *MarketService) GetPrices(
	ctx context.Context,
	symbols []string,
) map[string]*stockapi.QuoteResponse {

	type result struct {
		symbol string
		quote  *stockapi.QuoteResponse
	}

	ch := make(chan result)

	for _, sym := range symbols {
		go func(symbol string) {
			q, err := s.GetPrice(ctx, symbol)
			if err != nil {
				ch <- result{symbol, nil}
				return
			}
			ch <- result{symbol, q}
		}(sym)
	}

	results := make(map[string]*stockapi.QuoteResponse)

	for range symbols {
		res := <-ch
		if res.quote != nil {
			results[res.symbol] = res.quote
		}
	}

	return results
}

func (s *MarketService) StartPriceStream(
	ctx context.Context,
	symbols []string,
	interval time.Duration,
) <-chan map[string]*stockapi.QuoteResponse {

	out := make(chan map[string]*stockapi.QuoteResponse)

	go func() {
		ticker := time.NewTicker(interval)
		defer ticker.Stop()
		defer close(out)

		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				prices := s.GetPrices(ctx, symbols)
				select {
				case out <- prices:
				case <-ctx.Done():
					return
				}
			}
		}
	}()

	return out
}

// func (s *MarketService) RunAutoUpdater(
// 	symbols []string,
// 	interval time.Duration,
// ) {

// 	go func() {
// 		ticker := time.NewTicker(interval)
// 		defer ticker.Stop()

// 		for range ticker.C {
// 			ctx := context.Background()

// 			for _, symbol := range symbols {
// 				quote, err := s.GetPrice(ctx, symbol)
// 				if err != nil {
// 					continue
// 				}
// 				s.cache.SetPrice(ctx, symbol, quote)
// 			}
// 		}
// 	}()
// }

func (s *MarketService) GetQuote(ctx context.Context, ticker string) (*stockapi.MarketTickerResponse, error) {
	quote, err := s.GetPrice(ctx, ticker)
	if err != nil {
		return nil, err
	}
	data := quote.Body.PrimaryData
	return &stockapi.MarketTickerResponse{
		Meta: stockapi.MarketMeta{
			Version: quote.Meta.Version, Status: http.StatusOK, Copywrite: quote.Meta.Copywrite, TotalRecord: 1,
		},
		Body: []stockapi.MarketTicker{{
			Symbol: quote.Body.Symbol, Name: quote.Body.CompanyName, LastSale: data.LastSalePrice,
			NetChange: data.NetChange, PctChange: data.PercentageChange,
		}},
	}, nil
}
