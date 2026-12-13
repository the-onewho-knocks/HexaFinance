package services

import (
	"context"
	"encoding/json"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/stockapi"
)

const cnbcMarketsFeed = "https://www.cnbc.com/id/20910258/device/rss/rss.html"
const maxNewsResponseBytes = 1 << 20

func (s *MarketService) GetMarketNews(ctx context.Context, ticker string) (*stockapi.NewsResponse, error) {
	ticker = strings.ToUpper(strings.TrimSpace(ticker))
	if !marketSymbol.MatchString(ticker) {
		return nil, errors.New("invalid market symbol")
	}
	key := "news:v3:" + ticker

	var cached stockapi.NewsResponse
	if s.cache.Get(ctx, key, &cached) && len(cached.Data) > 0 {
		return &cached, nil
	}

	if items, err := stockapi.YahooNews(ctx, ticker); err == nil && len(items.Data) > 0 {
		s.cache.Set(ctx, key, items, 2*time.Minute)
		return items, nil
	}
	if s.apiKey != "" {
		items, err := s.rapidNews(ctx, ticker)
		if err == nil && len(items.Data) > 0 {
			s.cache.Set(ctx, key, items, 2*time.Minute)
			return items, nil
		}
	}

	topic := ticker + " stock"
	switch ticker {
	case "SPY":
		topic = "US stock market S&P 500"
	case "QQQ":
		topic = "Nasdaq 100 stock market"
	}
	query := url.Values{"q": {topic + " when:7d"}, "hl": {"en-US"}, "gl": {"US"}, "ceid": {"US:en"}}
	items, err := s.rssNews(ctx, "https://news.google.com/rss/search?"+query.Encode(), "Google News")
	if err != nil && ticker == "SPY" {
		items, err = s.rssNews(ctx, cnbcMarketsFeed, "CNBC")
	}
	if err != nil {
		return nil, err
	}
	s.cache.Set(ctx, key, items, 2*time.Minute)
	return items, nil
}

func (s *MarketService) rapidNews(ctx context.Context, ticker string) (*stockapi.NewsResponse, error) {
	endpoint := "https://yahoo-finance15.p.rapidapi.com/api/v2/markets/news?ticker=" + url.QueryEscape(ticker) + "&type=ALL"
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("X-RapidAPI-Host", "yahoo-finance15.p.rapidapi.com")
	req.Header.Set("X-RapidAPI-Key", s.apiKey)
	resp, err := s.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("news provider returned status %d", resp.StatusCode)
	}
	var data stockapi.NewsResponse
	err = json.NewDecoder(io.LimitReader(resp.Body, maxNewsResponseBytes)).Decode(&data)
	return &data, err
}

func (s *MarketService) rssNews(ctx context.Context, endpoint, defaultPublisher string) (*stockapi.NewsResponse, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/rss+xml, application/xml")
	resp, err := s.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("news feed returned status %d", resp.StatusCode)
	}
	return parseRSSNews(io.LimitReader(resp.Body, maxNewsResponseBytes), defaultPublisher)
}

func parseRSSNews(reader io.Reader, defaultPublisher string) (*stockapi.NewsResponse, error) {
	var feed struct {
		Items []struct {
			Title  string `xml:"title"`
			Link   string `xml:"link"`
			Source string `xml:"source"`
			Date   string `xml:"pubDate"`
		} `xml:"channel>item"`
	}
	if err := xml.NewDecoder(reader).Decode(&feed); err != nil {
		return nil, err
	}

	data := &stockapi.NewsResponse{}
	seen := make(map[string]bool)
	for _, article := range feed.Items {
		link, err := url.Parse(strings.TrimSpace(article.Link))
		title := strings.TrimSpace(article.Title)
		if err != nil || link.Host == "" || (link.Scheme != "https" && link.Scheme != "http") || title == "" || seen[title] {
			continue
		}
		seen[title] = true
		publisher := strings.TrimSpace(article.Source)
		if publisher == "" {
			publisher = defaultPublisher
		} else {
			title = strings.TrimSuffix(title, " - "+publisher)
		}
		var date string
		if published, err := http.ParseTime(article.Date); err == nil {
			date = published.Format(time.RFC3339)
		} else if published, err := time.Parse(time.RFC1123Z, article.Date); err == nil {
			date = published.Format(time.RFC3339)
		}
		data.Data = append(data.Data, stockapi.NewsItem{Title: title, Link: link.String(), Publisher: publisher, PubDate: date})
		if len(data.Data) == 30 {
			break
		}
	}
	if len(data.Data) == 0 {
		return nil, errors.New("news feed contained no articles")
	}
	return data, nil
}
