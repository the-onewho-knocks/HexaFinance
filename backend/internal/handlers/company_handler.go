package handler

import (
	"net/http"
	"strings"

	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/services"
)

type IndianStockHandler struct {
	service *services.IndianStockService
}

func NewIndianStockHandler(service *services.IndianStockService) *IndianStockHandler {
	return &IndianStockHandler{service: service}
}

// GET /stocks/indian?name=tata steel
func (h *IndianStockHandler) GetStockByName(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimSpace(r.URL.Query().Get("name"))
	if name == "" || len(name) > 100 {
		http.Error(w, "name query param required", http.StatusBadRequest)
		return
	}

	quote, err := h.service.GetStockByName(r.Context(), name)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadGateway)
		return
	}

	writeJSON(w, http.StatusOK, quote)
}
