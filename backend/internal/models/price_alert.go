package models

import (
	"time"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
)

type PriceAlert struct {
	ID             uuid.UUID        `json:"id"`
	Symbol         string           `json:"symbol"`
	Direction      string           `json:"direction"`
	Threshold      decimal.Decimal  `json:"threshold"`
	CreatedAt      time.Time        `json:"created_at"`
	TriggeredAt    *time.Time       `json:"triggered_at"`
	TriggeredPrice *decimal.Decimal `json:"triggered_price"`
}

func (a PriceAlert) Matches(price decimal.Decimal) bool {
	if !price.IsPositive() || a.TriggeredAt != nil {
		return false
	}
	return (a.Direction == "above" && price.GreaterThanOrEqual(a.Threshold)) ||
		(a.Direction == "below" && price.LessThanOrEqual(a.Threshold))
}
