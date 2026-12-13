package services

import (
	"context"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
)

type DashboardService struct {
	networthService *NetworthService
	expenseService  *ExpenseService
}

func NewDashboardService(networthService *NetworthService, expenseService *ExpenseService) *DashboardService {
	return &DashboardService{networthService: networthService, expenseService: expenseService}
}

func (s *DashboardService) AggregateDashboard(ctx context.Context, userID uuid.UUID) (
	*models.NetWorthBreakdown, decimal.Decimal, []models.Expense, error,
) {
	networth, err := s.networthService.currentNetworth(ctx, userID, false)
	if err != nil {
		return nil, decimal.Zero, nil, err
	}

	expenses, err := s.expenseService.ListExpenses(ctx, userID)
	if err != nil {
		return nil, decimal.Zero, nil, err
	}
	return networth, networth.PortfolioValue, expenses, nil
}
