package handler

import (
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/middleware"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/services"
)

type TransactionHandler struct {
	transactionService *services.TransactionService
}

func NewTransactionHandler(transactionService *services.TransactionService) *TransactionHandler {
	return &TransactionHandler{transactionService: transactionService}
}

func (h *TransactionHandler) Buy(w http.ResponseWriter, r *http.Request) {
	h.execute(w, r, models.SideBuy)
}

func (h *TransactionHandler) Sell(w http.ResponseWriter, r *http.Request) {
	h.execute(w, r, models.SideSell)
}

func (h *TransactionHandler) execute(w http.ResponseWriter, r *http.Request, side models.OrderSide) {
	var req struct {
		UserID   uuid.UUID `json:"user_id"`
		Symbol   string    `json:"symbol"`
		Quantity string    `json:"quantity"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&req); err != nil {
		http.Error(w, "invalid transaction request", http.StatusBadRequest)
		return
	}
	sessionUser := r.Context().Value(middleware.UserIDKey).(uuid.UUID)
	if req.UserID != uuid.Nil && req.UserID != sessionUser {
		http.Error(w, "access denied", http.StatusForbidden)
		return
	}
	quantity, err := strconv.ParseInt(req.Quantity, 10, 32)
	if err != nil || quantity <= 0 {
		http.Error(w, "quantity must be a positive whole number", http.StatusBadRequest)
		return
	}
	qty := decimal.NewFromInt(quantity)
	trade, err := h.transactionService.Execute(r.Context(), sessionUser, req.Symbol, qty, side)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"status": "order executed successfully", "transaction": trade})
}

func (h *TransactionHandler) GetTransactions(w http.ResponseWriter, r *http.Request) {
	userID, err := uuid.Parse(chi.URLParam(r, "user_id"))
	if err != nil {
		http.Error(w, "invalid user_id", http.StatusBadRequest)
		return
	}
	transactions, err := h.transactionService.GetTransactions(r.Context(), userID)
	if err != nil {
		http.Error(w, "could not load transactions", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, transactions)
}
