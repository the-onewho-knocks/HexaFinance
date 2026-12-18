package services

import (
	"math"
	"testing"

	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/stockapi"
)

func TestIndicatorsUseClosingPrices(t *testing.T) {
	bars := []stockapi.PriceBar{{Timestamp: 1, Close: 10}, {Timestamp: 2, Close: 12},
		{Timestamp: 3, Close: 11}, {Timestamp: 4, Close: 12}}
	sma := smaPoints(bars, 2)
	if len(sma) != 3 || sma[0].Timestamp != 2 || sma[0].SMA != 11 || sma[2].SMA != 11.5 {
		t.Fatalf("unexpected SMA: %+v", sma)
	}
	rsi := rsiPoints(bars, 2)
	if len(rsi) != 2 || rsi[0].Timestamp != 3 ||
		math.Abs(rsi[0].RSI-100*2.0/3) > 0.001 || math.Abs(rsi[1].RSI-80) > 0.001 {
		t.Fatalf("unexpected RSI: %+v", rsi)
	}
}
