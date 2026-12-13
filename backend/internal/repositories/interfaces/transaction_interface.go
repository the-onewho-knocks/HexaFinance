package interfaces

import (
	"context"
	"github.com/google/uuid"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
)

type TransactionRepository interface {
	BaseRepository

	ExecuteTrade(ctx context.Context, trade *models.Transaction, quantity int) error
	GetTransaction(userID uuid.UUID) ([]models.Transaction, error)
}
