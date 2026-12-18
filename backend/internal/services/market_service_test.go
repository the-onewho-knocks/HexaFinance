package services

import (
	"io"
	"net/http"
	"slices"
	"strings"
	"testing"
)

type quoteTransport func(*http.Request) (*http.Response, error)

func (transport quoteTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	return transport(request)
}

func TestFetchPriceRetriesEmptyStockQuoteAsETF(t *testing.T) {
	var requestedTypes []string
	service := &MarketService{
		apiKey: "test-key",
		client: &http.Client{Transport: quoteTransport(func(request *http.Request) (*http.Response, error) {
			assetType := request.URL.Query().Get("type")
			requestedTypes = append(requestedTypes, assetType)
			if request.URL.Query().Get("ticker") != "SPY" {
				t.Fatalf("unexpected quote request: %s", request.URL)
			}
			body := `{"meta":{"status":200},"body":null}`
			if assetType == "ETF" {
				body = `{"meta":{"status":200},"body":{"symbol":"SPY","primaryData":{"lastSalePrice":"$500.50"}}}`
			}
			return &http.Response{StatusCode: http.StatusOK, Body: io.NopCloser(strings.NewReader(body))}, nil
		})},
	}

	quote, err := service.fetchPrice(t.Context(), "SPY")
	if err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(requestedTypes, []string{"STOCKS", "ETF"}) || quote.Body.PrimaryData.LastSalePrice != "$500.50" {
		t.Fatalf("unexpected provider requests %v or quote %+v", requestedTypes, quote)
	}
}
