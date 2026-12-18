package stockapi

import (
	"context"
	"encoding/json"
	"fmt"
	"net/url"
	"strconv"
	"time"
)

func YahooHistoricalStats(ctx context.Context, symbol, stats string) (HistoricalStats, error) {
	switch stats {
	case "dividends", "splits":
		return yahooCorporateActions(ctx, symbol, stats)
	case "quarter_results":
		return yahooQuarterResults(ctx, symbol)
	default:
		return nil, fmt.Errorf("unsupported historical stats %q", stats)
	}
}

func yahooCorporateActions(ctx context.Context, symbol, stats string) (HistoricalStats, error) {
	var payload struct {
		Chart struct {
			Result []struct {
				Events map[string]map[string]struct {
					Date                   int64
					Amount                 *float64
					Numerator, Denominator float64
				}
			}
		}
	}
	query := url.Values{"range": {"max"}, "interval": {"1mo"}, "events": {"div,splits"}}
	if err := yahooJSON(ctx, "/v8/finance/chart/"+url.PathEscape(symbol)+"?"+query.Encode(), &payload); err != nil {
		return nil, err
	}
	if len(payload.Chart.Result) == 0 {
		return nil, fmt.Errorf("no historical data for %s", symbol)
	}
	values := make(map[string]float64)
	for _, event := range payload.Chart.Result[0].Events[stats] {
		if event.Date <= 0 {
			continue
		}
		date := time.Unix(event.Date, 0).UTC().Format(time.DateOnly)
		switch {
		case stats == "dividends" && event.Amount != nil:
			values[date] = *event.Amount
		case stats == "splits" && event.Numerator > 0 && event.Denominator > 0:
			values[date] = event.Numerator / event.Denominator
		}
	}
	return HistoricalStats{stats: values}, nil
}

func yahooQuarterResults(ctx context.Context, symbol string) (HistoricalStats, error) {
	const operatingRevenue = "quarterlyOperatingRevenue"
	const totalRevenue = "quarterlyTotalRevenue"
	const netIncome = "quarterlyNetIncome"
	const eps = "quarterlyDilutedEPS"
	const operatingIncome = "quarterlyOperatingIncome"
	now := time.Now()
	query := url.Values{
		"symbol":  {symbol},
		"type":    {operatingRevenue + "," + totalRevenue + "," + netIncome + "," + eps + "," + operatingIncome},
		"period1": {strconv.FormatInt(now.AddDate(-5, 0, 0).Unix(), 10)},
		"period2": {strconv.FormatInt(now.Unix(), 10)},
	}
	var payload struct {
		Timeseries struct {
			Result []map[string]json.RawMessage
		}
	}
	if err := yahooJSON(ctx, "/ws/fundamentals-timeseries/v1/finance/timeseries/"+url.PathEscape(symbol)+"?"+query.Encode(), &payload); err != nil {
		return nil, err
	}
	stats := make(HistoricalStats)
	for _, series := range payload.Timeseries.Result {
		for field, name := range map[string]string{
			operatingRevenue: "operating_revenue", totalRevenue: "total_revenue", netIncome: "net_income",
			eps: "diluted_eps", operatingIncome: "operating_income",
		} {
			encoded, ok := series[field]
			if !ok {
				continue
			}
			var points []struct {
				AsOfDate      string
				ReportedValue struct{ Raw *float64 }
			}
			if err := json.Unmarshal(encoded, &points); err != nil {
				return nil, err
			}
			values := make(map[string]float64)
			for _, point := range points {
				if point.AsOfDate != "" && point.ReportedValue.Raw != nil {
					values[point.AsOfDate] = *point.ReportedValue.Raw
				}
			}
			if len(values) > 0 {
				stats[name] = values
			}
		}
	}
	if len(stats) == 0 {
		return nil, fmt.Errorf("no quarterly results for %s", symbol)
	}
	return stats, nil
}
