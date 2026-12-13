package handler

import (
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/services"
)

type HeatmapHandler struct {
	service *services.HeatmapService
}

func NewHeatmapHandler(service *services.HeatmapService) *HeatmapHandler {
	return &HeatmapHandler{service: service}
}

// GET /heatmap/market?page=1
func (h *HeatmapHandler) GetMarketHeatmap(
	w http.ResponseWriter,
	r *http.Request,
) {

	page := 1
	if value := r.URL.Query().Get("page"); value != "" {
		number, err := strconv.Atoi(value)
		if err != nil || number < 1 || number > 10000 {
			http.Error(w, "invalid heatmap page", http.StatusBadRequest)
			return
		}
		page = number
	}

	data, err := h.service.GetMarketHeatmap(r.Context(), page)
	if err != nil {
		http.Error(w, "market data provider unavailable", http.StatusBadGateway)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(data)
}
