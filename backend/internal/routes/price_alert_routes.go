package routes

import (
	"github.com/go-chi/chi/v5"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/handlers"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/middleware"
)

func RegisterPriceAlertRoutes(r chi.Router, h *handler.PriceAlertHandler) {
	r.Route("/users/{userID}/alerts", func(r chi.Router) {
		r.Use(middleware.Auth, middleware.Owner("userID"))
		r.Get("/", h.List)
		r.Post("/", h.Create)
		r.Post("/check", h.Check)
		r.Delete("/{alertID}", h.Delete)
	})
}
