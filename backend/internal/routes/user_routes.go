package routes

import (
	"github.com/go-chi/chi/v5"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/handlers"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/middleware"
)

func RegisterUserRoutes(r chi.Router, h *handler.UserHandler) {
	r.With(middleware.Auth).Get("/users/me", h.GetCurrentUser)
	admin := r.With(middleware.Auth, middleware.Admin)
	admin.Post("/users", h.CreateUser)
	admin.Get("/users/email/{email}", h.GetUserByEmail)
	owner := r.With(middleware.Auth, middleware.Owner("id"))
	owner.Get("/users/{id}", h.GetUserByID)
	owner.Patch("/users/{id}", h.UpdateUser)
	owner.Post("/users/{id}/balance/add", h.IncrementFakeBalance)
	owner.Post("/users/{id}/balance/deduct", h.DeductFakeBalance)
}
