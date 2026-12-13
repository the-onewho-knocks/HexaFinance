package services

import (
	"testing"

	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
)

func TestHeatmapBlocksKeepValidChangesOnly(t *testing.T) {
	rows := []models.MarketTicker{
		{Symbol: "AAPL", Name: "Apple", PctChange: "−2.1%", MarketCap: "5,122,594,155,000"},
		{Symbol: "AAPL", PctChange: "1.2%"},
		{Symbol: "MISSING", PctChange: "N/A"},
		{Symbol: "NONFINITE", PctChange: "NaN"},
		{Symbol: "FLAT", PctChange: "0%", MarketCap: "N/A"},
	}
	got := heatmapBlocks(rows, "Nasdaq")
	if len(got) != 2 || got[0].Symbol != "AAPL" || got[0].ChangePct != -2.1 || got[0].Value != 5122594155000 ||
		got[0].Source != "Nasdaq" || got[1].ChangePct != 0 || got[1].Value != 0 {
		t.Fatalf("unexpected heatmap: %+v", got)
	}
}
