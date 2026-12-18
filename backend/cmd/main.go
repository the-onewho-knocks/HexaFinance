package main

import (
	"context"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/cache"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/config"
	handler "github.com/the-onewho-knocks/finance-Simulation/backend/internal/handlers"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/repositories/pgx"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/routes"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/services"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/stockapi"
)

func main() {

	cfg := config.LoadConfig()

	dbPool, err := pgxpool.New(context.Background(), cfg.DatabaseURL)
	if err != nil {
		log.Fatal("failed to connect to database:", err)
	}
	defer dbPool.Close()

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	err = dbPool.Ping(ctx)
	cancel()
	if err != nil {
		log.Fatal("PostgreSQL is unreachable")
	}
	log.Println("connected to postgreSQL successfully")

	cache.InitializeRedis(cfg)

	stockCache := cache.NewStockCache()
	marketCache := cache.NewMarketCache(cache.RedisClient)
	heatmapCache := cache.NewHeatMapCache(cache.RedisClient)

	rapidApiClient := stockapi.NewRapidApiClient(
		cfg.RapidAPIKey,
		cfg.RapidAPIHost,
	)

	userRepo := pgx.NewUserRepository(dbPool)
	adminRepo := pgx.NewAdminRepository(dbPool)
	portfolioRepo := pgx.NewPortfolioRepository(dbPool)
	transactionRepo := pgx.NewTransactionRepository(dbPool)
	expenseRepo := pgx.NewExpenseRepository(dbPool)
	plannedExpenseRepo := pgx.NewPlannedExpenseRepository(dbPool)
	networthRepo := pgx.NewNetworthRepository(dbPool)

	userService := services.NewUserService(userRepo)
	adminService := services.NewAdminService(adminRepo)
	authService := services.NewAuthService(userService)

	expenseService := services.NewExpenseService(expenseRepo)
	plannedExpenseService := services.NewPlannedExpenseService(plannedExpenseRepo)

	portfolioService := services.NewPortfolioService(
		portfolioRepo,
		stockCache,
	)

	networthService := services.NewNetworthService(
		networthRepo,
		userRepo,
		portfolioService,
		expenseService,
	)

	marketService := services.NewMarketService(cfg.RapidAPIKey, marketCache, stockCache)
	transactionService := services.NewTransactionService(transactionRepo, marketService, networthService)

	heatmapService := services.NewHeatmapService(heatmapCache)

	dashboardService := services.NewDashboardService(networthService, expenseService)

	historyCache := cache.NewHistoryCache()
	historyService := services.NewHistoryService(*rapidApiClient, historyCache)
	historyHandler := handler.NewHistoryHandler(historyService)

	indianStockService := services.NewIndianStockService()
	indianStockHandler := handler.NewIndianStockHandler(indianStockService)

	indicatorService := services.NewIndicatorService(cache.NewIndicatorCache(cache.RedisClient))
	indicatorHandler := handler.NewIndicatorHandler(indicatorService)

	researchHandler := handler.NewResearchHandler(cfg.StockResearchAIURL)

	h := &routes.Handlers{
		Auth:           handler.NewAuthHandler(authService),
		User:           handler.NewUserHandler(userService),
		Admin:          handler.NewAdminHandler(adminService),
		Portfolio:      handler.NewPortfolioHandler(portfolioService),
		Transaction:    handler.NewTransactionHandler(transactionService),
		Expense:        handler.NewExpenseHandler(expenseService),
		PriceAlert:     handler.NewPriceAlertHandler(pgx.NewPriceAlertRepository(dbPool), marketService),
		PlannedExpense: handler.NewPlannedExpenseHandler(plannedExpenseService),
		Networth:       handler.NewNetworthHandler(networthService),
		Market:         handler.NewMarketHandler(marketService),
		Heatmap:        handler.NewHeatmapHandler(heatmapService),
		Dashboard:      handler.NewDashboardHandler(dashboardService),
		Research:       researchHandler,
		History:        historyHandler,
		IndianStock:    indianStockHandler,
		Indicator:      indicatorHandler,
	}

	r := chi.NewRouter()

	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)

	allowedOrigins := []string{"http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"}
	if origin := strings.TrimSpace(os.Getenv("APP_FRONTEND_ORIGIN")); strings.HasPrefix(origin, "https://") && !strings.Contains(origin, "*") {
		allowedOrigins = append(allowedOrigins, origin)
	}
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   allowedOrigins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-Requested-With"},
		ExposedHeaders:   []string{"Link"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	r.Get("/health", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("OK"))
	})

	r.Mount("/", routes.RegisterRoutes(h))

	srv := &http.Server{
		Addr:    net.JoinHostPort(cfg.AppHost, cfg.AppPort),
		Handler: webHandler(r, os.Getenv("APP_STATIC_DIR")),
	}

	go func() {
		log.Println("Server running on port", cfg.AppPort)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatal(err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt, syscall.SIGTERM)
	<-quit

	ctx, cancel = context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	srv.Shutdown(ctx)
}
