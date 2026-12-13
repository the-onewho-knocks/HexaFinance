package routes

import (
	"github.com/go-chi/chi/v5"
	handler "github.com/the-onewho-knocks/finance-Simulation/backend/internal/handlers"
)

// RegisterAuthRoutes registers authentication-related routes
func RegisterAuthRoutes(r chi.Router, authHandler *handler.AuthHandler) {

	// Auth routes group
	r.Route("/auth", func(r chi.Router) {

		// POST /auth/login
		// Body: { "email": "...", "password": "..." }
		r.Post("/login", authHandler.Login)
		r.Post("/register", authHandler.Register)

		// POST /auth/google
		// Body: { "id_token": "<google-id-token>" }
		r.Post("/google", authHandler.GoogleLogin)
	})
}
