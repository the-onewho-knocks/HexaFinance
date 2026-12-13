package services

import (
	"context"
	"errors"
	"net/mail"
	"os"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/the-onewho-knocks/finance-Simulation/backend/internal/models"
	"golang.org/x/crypto/bcrypt"
	"google.golang.org/api/idtoken"
)

type AuthService struct {
	userService *UserService
}

func NewAuthService(userService *UserService) *AuthService {
	return &AuthService{userService: userService}
}

func (s *AuthService) Register(ctx context.Context, email, name, password string) (*models.User, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	name = strings.TrimSpace(name)
	address, err := mail.ParseAddress(email)
	if err != nil || address.Address != email || name == "" || len(password) < 8 || len(password) > 72 {
		return nil, errors.New("valid email, name and password of 8–72 bytes required")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return nil, err
	}
	return s.userService.createUser(ctx, email, name, "", "", string(hash))
}

func (s *AuthService) Login(ctx context.Context, email, password string) (*models.User, error) {
	user, err := s.userService.GetUserByEmail(ctx, strings.ToLower(strings.TrimSpace(email)))
	if err != nil || len(password) > 72 || bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password)) != nil {
		return nil, errors.New("invalid credentials")
	}
	return user, nil
}

func (s *AuthService) GoogleLogin(ctx context.Context, token string) (*models.User, error) {
	clientID := os.Getenv("GOOGLE_CLIENT_ID")
	if token == "" || clientID == "" {
		return nil, errors.New("Google sign-in unavailable")
	}

	payload, err := idtoken.Validate(ctx, token, clientID)
	if err != nil || (payload.Issuer != "accounts.google.com" && payload.Issuer != "https://accounts.google.com") {
		return nil, errors.New("invalid Google token")
	}

	email, _ := payload.Claims["email"].(string)
	verified, _ := payload.Claims["email_verified"].(bool)
	if !verified || email == "" || payload.Subject == "" {
		return nil, errors.New("verified Google account required")
	}
	email = strings.ToLower(email)
	user, err := s.userService.GetUserByEmail(ctx, email)
	if err == nil {
		if user.GoogleID == payload.Subject {
			return user, nil
		}
		// Earlier accounts did not store a Google subject. Only Google-managed addresses can recover that way.
		domain, _ := payload.Claims["hd"].(string)
		if user.GoogleID == "" && user.PasswordHash == "" && (strings.HasSuffix(email, "@gmail.com") || domain != "") {
			return user, nil
		}
		return nil, errors.New("use your existing sign-in method")
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}

	name, _ := payload.Claims["name"].(string)
	picture, _ := payload.Claims["picture"].(string)
	return s.userService.CreateUser(ctx, email, name, picture, payload.Subject)
}
