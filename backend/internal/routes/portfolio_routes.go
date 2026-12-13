package routes

import (
	"github.com/go-chi/chi/v5"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/handlers"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/middleware"
)

func RegisterPortfolioRoutes(
	r chi.Router,
	h *handler.PortfolioHandler,
) {
	r.Route("/portfolio", func(r chi.Router) {
		r.Use(middleware.Auth)

		// portfolio listing
		r.With(middleware.Owner("user_id")).Get("/{user_id}", h.GetPortfolio)

		// portfolio metrics (market value, invested amount)
		r.With(middleware.Owner("user_id")).Get("/{user_id}/metrics", h.GetPortfolioMetrics)

		// trading actions
		//this are admin internal actions the user should not use this functions actully
		r.With(middleware.Admin).Post("/buy", h.BuyStock)
		r.With(middleware.Admin).Post("/sell", h.SellStock)
	})
}
