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

func yahooJSON(ctx context.Context, path string, result any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://query1.finance.yahoo.com"+path, nil)
	if err != nil {
		return err
	}
	req.Header.Set("User-Agent", "Mozilla/5.0")
	resp, err := nasdaqClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("market feed returned %d", resp.StatusCode)
	}
	return json.NewDecoder(io.LimitReader(resp.Body, 8<<20)).Decode(result)
}

func YahooQuote(ctx context.Context, symbol string) (*QuoteResponse, error) {
	return yahooQuote(ctx, symbol, "USD")
}

func yahooQuote(ctx context.Context, symbol, currency string) (*QuoteResponse, error) {
	var payload struct {
		Chart struct {
			Result []struct {
				Meta struct {
					Symbol, Currency, ShortName string
					RegularMarketPrice          float64
					ChartPreviousClose          float64
					RegularMarketTime           int64
					RegularMarketVolume         int64
				}
			}
		}
	}
	if err := yahooJSON(ctx, "/v8/finance/chart/"+url.PathEscape(symbol)+"?interval=1d&range=1d", &payload); err != nil {
		return nil, err
	}
	if len(payload.Chart.Result) == 0 {
		return nil, fmt.Errorf("Yahoo Finance quote unavailable for %s", symbol)
	}
	meta := payload.Chart.Result[0].Meta
	price := meta.RegularMarketPrice
	if meta.Symbol != symbol || meta.Currency != currency || meta.RegularMarketTime <= 0 || price <= 0 || math.IsInf(price, 0) {
		return nil, fmt.Errorf("Yahoo Finance quote unavailable for %s", symbol)
	}
	data := PrimaryData{
		LastSalePrice:      strconv.FormatFloat(price, 'f', -1, 64),
		LastTradeTimestamp: time.Unix(meta.RegularMarketTime, 0).UTC().Format(time.RFC3339),
	}
	if meta.RegularMarketVolume > 0 {
		data.Volume = strconv.FormatInt(meta.RegularMarketVolume, 10)
	}
	if meta.ChartPreviousClose > 0 {
		change := price - meta.ChartPreviousClose
		data.NetChange = fmt.Sprintf("%.2f", change)
		data.PercentageChange = fmt.Sprintf("%.2f%%", 100*change/meta.ChartPreviousClose)
	}
	return &QuoteResponse{
		Meta: Meta{Status: http.StatusOK, Copywrite: "Yahoo Finance"},
		Body: QuoteBody{Symbol: meta.Symbol, CompanyName: meta.ShortName, Currency: meta.Currency, PrimaryData: data},
	}, nil
}

func YahooMarketTickers(ctx context.Context, page int) ([]models.MarketTicker, error) {
	const pageSize = 25
	var payload struct {
		Finance struct {
			Result []struct {
				Quotes []struct {
					Symbol, ShortName, Currency, QuoteType string
					RegularMarketChangePercent             *float64
					MarketCap                              *float64
				}
			}
		}
	}
	path := fmt.Sprintf("/v1/finance/screener/predefined/saved?scrIds=most_actives&count=%d&start=%d", pageSize, (page-1)*pageSize)
	if err := yahooJSON(ctx, path, &payload); err != nil {
		return nil, err
	}
	if len(payload.Finance.Result) == 0 {
		return nil, fmt.Errorf("market screener unavailable")
	}
	tickers := make([]models.MarketTicker, 0, pageSize)
	for _, quote := range payload.Finance.Result[0].Quotes {
		if quote.Currency != "USD" || quote.QuoteType != "EQUITY" || quote.RegularMarketChangePercent == nil {
			continue
		}
		ticker := models.MarketTicker{Symbol: quote.Symbol, Name: quote.ShortName,
			PctChange: strconv.FormatFloat(*quote.RegularMarketChangePercent, 'f', -1, 64)}
		if quote.MarketCap != nil {
			ticker.MarketCap = strconv.FormatFloat(*quote.MarketCap, 'f', -1, 64)
		}
		tickers = append(tickers, ticker)
	}
	return tickers, nil
}

type PriceBar struct {
	Timestamp int64
	Close     float64
}

func YahooHistory(ctx context.Context, symbol, period string) ([]HistoricalPrice, error) {
	query := url.Values{"interval": {"1d"}, "range": {period}}
	if period == "max" {
		query.Del("range")
		query.Set("period1", "-2208988800")
		query.Set("period2", strconv.FormatInt(time.Now().Unix(), 10))
	}
	bars, err := yahooPriceBars(ctx, symbol, query)
	if err != nil {
		return nil, err
	}
	prices := make([]HistoricalPrice, 0, len(bars))
	for _, bar := range bars {
		prices = append(prices, HistoricalPrice{Date: time.Unix(bar.Timestamp, 0).UTC().Format("2006-01-02"), Close: bar.Close})
	}
	return prices, nil
}

func YahooIndicatorBars(ctx context.Context, symbol, interval string) ([]PriceBar, error) {
	period, ok := map[string]string{
		"1m": "5d", "2m": "1mo", "5m": "1mo", "15m": "1mo", "30m": "1mo", "90m": "1mo",
		"60m": "1y", "1h": "1y", "1d": "5y", "5d": "max", "1wk": "max", "1mo": "max", "3mo": "max",
	}[interval]
	if !ok {
		return nil, fmt.Errorf("unsupported indicator interval %q", interval)
	}
	return yahooPriceBars(ctx, symbol, url.Values{"interval": {interval}, "range": {period}})
}

func yahooPriceBars(ctx context.Context, symbol string, query url.Values) ([]PriceBar, error) {
	var payload struct {
		Chart struct {
			Result []struct {
				Timestamp  []int64
				Indicators struct{ Quote []struct{ Close []*float64 } }
			}
		}
	}
	err := yahooJSON(ctx, "/v8/finance/chart/"+url.PathEscape(symbol)+"?"+query.Encode(), &payload)
	if err != nil {
		return nil, err
	}
	if len(payload.Chart.Result) == 0 || len(payload.Chart.Result[0].Indicators.Quote) == 0 {
		return nil, fmt.Errorf("no history for %s", symbol)
	}
	series := payload.Chart.Result[0]
	closes := series.Indicators.Quote[0].Close
	prices := make([]PriceBar, 0, len(closes))
	for i, t := range series.Timestamp {
		if i < len(closes) && closes[i] != nil {
			prices = append(prices, PriceBar{Timestamp: t, Close: *closes[i]})
		}
	}
	return prices, nil
}

func YahooNews(ctx context.Context, symbol string) (*NewsResponse, error) {
	var payload struct {
		News []struct {
			Title, Publisher, Link string
			ProviderPublishTime    int64
			Thumbnail              struct{ Resolutions []struct{ URL string } }
		}
	}
	err := yahooJSON(ctx, "/v1/finance/search?quotesCount=0&newsCount=20&q="+url.QueryEscape(symbol), &payload)
	if err != nil {
		return nil, err
	}
	result := &NewsResponse{}
	for _, n := range payload.News {
		if n.Title == "" || !strings.HasPrefix(n.Link, "https://") {
			continue
		}
		item := NewsItem{Title: n.Title, Link: n.Link, Publisher: n.Publisher}
		if n.ProviderPublishTime > 0 {
			item.PubDate = time.Unix(n.ProviderPublishTime, 0).UTC().Format(time.RFC3339)
		}
		for _, r := range n.Thumbnail.Resolutions {
			if strings.HasPrefix(r.URL, "https://") {
				item.Image = r.URL
				break
			}
		}
		result.Data = append(result.Data, item)
	}
	return result, nil
}
