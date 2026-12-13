package handler

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"regexp"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/middleware"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/repositories/pgx"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/services"
)

var alertThreshold = regexp.MustCompile(`^[0-9]{1,10}(\.[0-9]{1,4})?$`)
var alertPriceFormatting = regexp.MustCompile(`[$,\s]`)

type PriceAlertHandler struct {
	alerts *pgx.PriceAlertRepository
	market *services.MarketService
}

func NewPriceAlertHandler(alerts *pgx.PriceAlertRepository, market *services.MarketService) *PriceAlertHandler {
	return &PriceAlertHandler{alerts: alerts, market: market}
}

func (h *PriceAlertHandler) List(w http.ResponseWriter, r *http.Request) {
	userID := r.Context().Value(middleware.UserIDKey).(uuid.UUID)
	alerts, err := h.alerts.List(r.Context(), userID)
	if err != nil {
		http.Error(w, "could not load price alerts", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, alerts)
}

func (h *PriceAlertHandler) Create(w http.ResponseWriter, r *http.Request) {
	userID := r.Context().Value(middleware.UserIDKey).(uuid.UUID)
	var input struct {
		Symbol    string `json:"symbol"`
		Direction string `json:"direction"`
		Threshold string `json:"threshold"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&input); err != nil {
		http.Error(w, "invalid price alert", http.StatusBadRequest)
		return
	}
	symbol := strings.ToUpper(strings.TrimSpace(input.Symbol))
	if !tickerPattern.MatchString(symbol) || (input.Direction != "above" && input.Direction != "below") || !alertThreshold.MatchString(input.Threshold) {
		http.Error(w, "enter a valid stock symbol, direction, and price with up to four decimal places", http.StatusBadRequest)
		return
	}
	threshold, err := decimal.NewFromString(input.Threshold)
	if err != nil || !threshold.IsPositive() {
		http.Error(w, "price must be greater than zero", http.StatusBadRequest)
		return
	}
	alert := models.PriceAlert{Symbol: symbol, Direction: input.Direction, Threshold: threshold}
	if err := h.alerts.Create(r.Context(), userID, &alert); err != nil {
		if errors.Is(err, pgx.ErrPriceAlertLimit) {
			http.Error(w, err.Error(), http.StatusConflict)
			return
		}
		http.Error(w, "could not create the price alert", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusCreated, alert)
}

func (h *PriceAlertHandler) Delete(w http.ResponseWriter, r *http.Request) {
	userID := r.Context().Value(middleware.UserIDKey).(uuid.UUID)
	alertID, err := uuid.Parse(chi.URLParam(r, "alertID"))
	if err != nil {
		http.Error(w, "invalid price alert", http.StatusBadRequest)
		return
	}
	if err := h.alerts.Delete(r.Context(), userID, alertID); err != nil {
		http.Error(w, "could not delete the price alert", http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *PriceAlertHandler) Check(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID := ctx.Value(middleware.UserIDKey).(uuid.UUID)
	alerts, err := h.alerts.List(ctx, userID)
	if err != nil {
		http.Error(w, "could not load price alerts", http.StatusInternalServerError)
		return
	}

	symbols := make([]string, 0)
	seen := make(map[string]bool)
	for _, alert := range alerts {
		if alert.TriggeredAt == nil && !seen[alert.Symbol] {
			seen[alert.Symbol] = true
			symbols = append(symbols, alert.Symbol)
		}
	}

	fired := make([]models.PriceAlert, 0)
	if len(symbols) == 0 {
		writeJSON(w, http.StatusOK, fired)
		return
	}
	quotes := h.market.GetPrices(ctx, symbols)
	if len(quotes) == 0 {
		http.Error(w, "price quotes are unavailable", http.StatusBadGateway)
		return
	}
	for _, alert := range alerts {
		quote := quotes[alert.Symbol]
		if quote == nil {
			continue
		}
		price, err := decimal.NewFromFormattedString(quote.Body.PrimaryData.LastSalePrice, alertPriceFormatting)
		if err != nil || !alert.Matches(price) {
			continue
		}
		triggered, err := h.alerts.Trigger(ctx, userID, &alert, price.Round(4))
		if err != nil {
			log.Printf("could not record price alert %s: %v", alert.ID, err)
			continue
		}
		if triggered {
			fired = append(fired, alert)
		}
	}
	writeJSON(w, http.StatusOK, fired)
}
