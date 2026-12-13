package stockapi

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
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

func FullHistory(ctx context.Context, symbol string) ([]HistoricalPrice, error) {
	var payload struct {
		Chart struct {
			Result []struct {
				Timestamp  []int64
				Indicators struct{ Quote []struct{ Close []*float64 } }
			}
		}
	}
	err := yahooJSON(ctx, "/v8/finance/chart/"+url.PathEscape(symbol)+"?interval=1d&period1=-2208988800&period2="+strconv.FormatInt(time.Now().Unix(), 10), &payload)
	if err != nil {
		return nil, err
	}
	if len(payload.Chart.Result) == 0 || len(payload.Chart.Result[0].Indicators.Quote) == 0 {
		return nil, fmt.Errorf("no history for %s", symbol)
	}
	series := payload.Chart.Result[0]
	closes := series.Indicators.Quote[0].Close
	prices := make([]HistoricalPrice, 0, len(closes))
	for i, t := range series.Timestamp {
		if i < len(closes) && closes[i] != nil {
			prices = append(prices, HistoricalPrice{Date: time.Unix(t, 0).UTC().Format("2006-01-02"), Close: *closes[i]})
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
