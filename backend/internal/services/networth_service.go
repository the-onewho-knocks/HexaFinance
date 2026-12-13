package services

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/repositories/interfaces"
)

var ErrIncompletePortfolioValuation = errors.New("cannot save net worth until every holding has a quote")

type NetworthService struct {
	networthRepo interfaces.NetworthRepository
	userRepo     interfaces.UserRepository
	portfolioSvc *PortfolioService
	expenseSvc   *ExpenseService
}

func NewNetworthService(
	networthRepo interfaces.NetworthRepository,
	userRepo interfaces.UserRepository,
	portfolioSvc *PortfolioService,
	expenseSvc *ExpenseService,
) *NetworthService {
	return &NetworthService{
		networthRepo: networthRepo,
		userRepo:     userRepo,
		portfolioSvc: portfolioSvc,
		expenseSvc:   expenseSvc,
	}
}

func (s *NetworthService) currentNetworth(
	ctx context.Context,
	userID uuid.UUID,
	requireCompleteValuation bool,
) (*models.NetWorthBreakdown, error) {

	user, err := s.userRepo.GetUserByID(userID)
	if err != nil {
		return nil, err
	}

	cash := decimal.NewFromFloat(user.Fake_Balance)

	portfolioValue, totalInvested, complete, err := s.portfolioSvc.portfolioMetrics(userID)
	if err != nil {
		return nil, err
	}
	if requireCompleteValuation && !complete {
		return nil, ErrIncompletePortfolioValuation
	}

	totalExpenses, err :=
		s.expenseSvc.GetTotalExpenses(ctx, userID)
	if err != nil {
		return nil, err
	}

	current := portfolioValue.
		Add(cash).
		Sub(totalExpenses)

	now := time.Now().UTC()

	return &models.NetWorthBreakdown{
		UserID:          userID,
		PortfolioValue:  portfolioValue,
		CashBalance:     cash,
		TotalExpenses:   totalExpenses,
		TotalInvested:   totalInvested,
		CurrentNetWorth: current,
		UpdatedAt:       now,
	}, nil
}

func (s *NetworthService) RecalculateNetworth(ctx context.Context, userID uuid.UUID) (*models.NetWorthBreakdown, error) {
	breakdown, err := s.currentNetworth(ctx, userID, true)
	if err != nil {
		return nil, err
	}

	if err := s.networthRepo.SaveBreakdown(breakdown); err != nil {
		return nil, err
	}

	if err := s.networthRepo.SaveNetworth(&models.Networth{
		UserID: userID,
		Total:  breakdown.CurrentNetWorth.InexactFloat64(),
	}); err != nil {
		return nil, err
	}

	if err := s.networthRepo.SaveNetWorthHistory(&models.NetWorthHistory{
		UserID:    userID,
		NetWorth:  breakdown.CurrentNetWorth,
		Timestamp: breakdown.UpdatedAt,
	}); err != nil {
		return nil, err
	}

	return breakdown, nil
}

func (s *NetworthService) GetLatestNetworth(
	ctx context.Context,
	userID uuid.UUID,
) (*models.Networth, error) {
	return s.networthRepo.GetLatestNetworth(userID)
}

func (s *NetworthService) GetNetworthHistory(
	ctx context.Context,
	userID uuid.UUID,
) ([]models.Networth, error) {
	return s.networthRepo.GetNetworthHistory(userID)
}

func (s *NetworthService) GetNetworthBreakdown(
	ctx context.Context,
	userID uuid.UUID,
) (*models.NetWorthBreakdown, error) {
	return s.networthRepo.GetBreakdown(userID)
}
