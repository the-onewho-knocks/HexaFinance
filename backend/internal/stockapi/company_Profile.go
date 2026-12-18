package stockapi

import (
	"context"
	"fmt"
	"net/url"
	"strings"
)

func YahooIndianStock(ctx context.Context, name string) (*QuoteResponse, error) {
	name = strings.TrimSpace(name)
	symbol := strings.ToUpper(name)
	if strings.HasSuffix(symbol, ".NS") || strings.HasSuffix(symbol, ".BO") {
		return yahooQuote(ctx, symbol, "INR")
	}

	var search struct {
		Quotes []struct {
			Symbol    string
			QuoteType string
		}
	}
	query := url.Values{"q": {name}, "quotesCount": {"10"}, "newsCount": {"0"}}
	if err := yahooJSON(ctx, "/v1/finance/search?"+query.Encode(), &search); err != nil {
		return nil, err
	}
	for _, quote := range search.Quotes {
		if quote.QuoteType == "EQUITY" && (strings.HasSuffix(quote.Symbol, ".NS") || strings.HasSuffix(quote.Symbol, ".BO")) {
			return yahooQuote(ctx, quote.Symbol, "INR")
		}
	}
	return nil, fmt.Errorf("Indian stock not found for %q", name)
}
