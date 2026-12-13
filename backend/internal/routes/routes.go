package routes

import (
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	handler "github.com/the-onewho-knocks/finance-Simulation/backend/internal/handlers"
)

type Handlers struct {
	Auth           *handler.AuthHandler
	User           *handler.UserHandler
	Admin          *handler.AdminHandler
	Portfolio      *handler.PortfolioHandler
	Transaction    *handler.TransactionHandler
	Market         *handler.MarketHandler
	Expense        *handler.ExpenseHandler
	PriceAlert     *handler.PriceAlertHandler
	PlannedExpense *handler.PlannedExpenseHandler
	Networth       *handler.NetworthHandler
	Heatmap        *handler.HeatmapHandler
	Dashboard      *handler.DashboardHandler
	Research       *handler.ResearchHandler
	History        *handler.HistoryHandler
	IndianStock    *handler.IndianStockHandler
	Indicator      *handler.IndicatorHandler
}

func RegisterRoutes(h *Handlers) chi.Router {
	router := chi.NewRouter()

	RegisterResearchRoutes(router.With(middleware.Timeout(120*time.Second)), h.Research)
	r := router.With(middleware.Timeout(60 * time.Second))

	// =========================
	// Public routes
	// =========================
	RegisterAuthRoutes(r, h.Auth)

	// =========================
	// App routes
	// =========================
	RegisterUserRoutes(r, h.User)
	RegisterAdminRoutes(r, h.Admin)
	RegisterPortfolioRoutes(r, h.Portfolio)
	RegisterTransactionRoutes(r, h.Transaction)
	RegisterExpenseRoutes(r, h.Expense)
	RegisterPriceAlertRoutes(r, h.PriceAlert)
	RegisterPlannedExpenseRoutes(r, h.PlannedExpense)
	RegisterNetworthRoutes(r, h.Networth)
	RegisterMarketRoutes(r, h.Market)
	RegisterHeatmapRoutes(r, h.Heatmap)
	RegisterDashboardRoutes(r, h.Dashboard)
	RegisterHistoryRoutes(r, h.History)
	RegisterIndianStockRoutes(r, h.IndianStock)
	IndicatorRoutes(r, h.Indicator)

	return router
}
