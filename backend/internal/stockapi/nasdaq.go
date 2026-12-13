package stockapi

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
)

const NasdaqScreenerPageSize = 24

var nasdaqClient = &http.Client{Timeout: 5 * time.Second}

func fetchNasdaq(ctx context.Context, path string, output any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://api.nasdaq.com"+path, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Origin", "https://www.nasdaq.com")
	req.Header.Set("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36")
	resp, err := nasdaqClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("Nasdaq returned status %d", resp.StatusCode)
	}
	return json.NewDecoder(io.LimitReader(resp.Body, 4<<20)).Decode(output)
}

func NasdaqMarketTickers(ctx context.Context, page int) ([]models.MarketTicker, error) {
	params := url.Values{
		"tableonly": {"true"},
		"download":  {"false"},
		"limit":     {strconv.Itoa(NasdaqScreenerPageSize)},
		"offset":    {strconv.Itoa((page - 1) * NasdaqScreenerPageSize)},
	}
	var result struct {
		Data *struct {
			Table struct {
				Rows []models.MarketTicker `json:"rows"`
			} `json:"table"`
		} `json:"data"`
	}
	if err := fetchNasdaq(ctx, "/api/screener/stocks?"+params.Encode(), &result); err != nil {
		return nil, err
	}
	if result.Data == nil {
		return nil, fmt.Errorf("Nasdaq returned no screener data")
	}
	return result.Data.Table.Rows, nil
}

func NasdaqQuote(ctx context.Context, symbol string) (*QuoteResponse, error) {
	for _, asset := range []string{"stocks", "etf"} {
		var result struct {
			Data *QuoteBody `json:"data"`
		}
		path := "/api/quote/" + url.PathEscape(symbol) + "/info?assetclass=" + asset
		if err := fetchNasdaq(ctx, path, &result); err != nil {
			return nil, err
		}
		if result.Data != nil && result.Data.PrimaryData.LastSalePrice != "" {
			return &QuoteResponse{Meta: Meta{Status: http.StatusOK, Copywrite: "Nasdaq"}, Body: *result.Data}, nil
		}
	}
	return nil, fmt.Errorf("Nasdaq quote unavailable for %s", symbol)
}

func NasdaqHistory(ctx context.Context, symbol string, from time.Time) ([]HistoricalPrice, error) {
	params := url.Values{"assetclass": {"stocks"}, "fromdate": {from.Format("2006-01-02")}, "limit": {"260"}}
	var result struct {
		Data *struct {
			Table *struct {
				Rows []struct {
					Date  string `json:"date"`
					Close string `json:"close"`
				} `json:"rows"`
			} `json:"tradesTable"`
		} `json:"data"`
	}
	path := "/api/quote/" + url.PathEscape(symbol) + "/historical?" + params.Encode()
	if err := fetchNasdaq(ctx, path, &result); err != nil {
		return nil, err
	}
	if result.Data == nil || result.Data.Table == nil {
		return nil, fmt.Errorf("Nasdaq history unavailable for %s", symbol)
	}
	prices := make([]HistoricalPrice, 0, len(result.Data.Table.Rows))
	for _, row := range result.Data.Table.Rows {
		date, dateErr := time.Parse("01/02/2006", row.Date)
		price, priceErr := strconv.ParseFloat(strings.NewReplacer("$", "", ",", "").Replace(row.Close), 64)
		if dateErr == nil && priceErr == nil && price > 0 && !math.IsInf(price, 0) {
			prices = append(prices, HistoricalPrice{Date: date.Format("2006-01-02"), Close: price})
		}
	}
	return prices, nil
}
