package routes

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/the-onewho-knocks/finance-Simulation/backend/pkg/utils"
)

func TestPrivateRoutesRequireAccountAccess(t *testing.T) {
	t.Setenv("JWT_SECRET", "test-secret")
	account := uuid.New()
	otherAccount := uuid.New().String()
	token, err := utils.GenerateToken(account, "test@example.com", false)
	if err != nil {
		t.Fatal(err)
	}

	router := RegisterRoutes(&Handlers{})
	cases := []struct {
		method string
		path   string
		token  string
		body   string
		want   int
	}{
		{http.MethodGet, "/users/me", "", "", http.StatusUnauthorized},
		{http.MethodPost, "/users/" + otherAccount + "/alerts/check", token, "{}", http.StatusForbidden},
		{http.MethodGet, "/portfolio/" + otherAccount, token, "", http.StatusForbidden},
		{http.MethodGet, "/users/" + otherAccount + "/expenses/", token, "", http.StatusForbidden},
		{http.MethodDelete, "/admin/users/" + otherAccount, token, "", http.StatusForbidden},
		{http.MethodPost, "/portfolio/buy", token, "{}", http.StatusForbidden},
	}
	for _, tc := range cases {
		t.Run(tc.method+" "+tc.path, func(t *testing.T) {
			request := httptest.NewRequest(tc.method, tc.path, strings.NewReader(tc.body))
			if tc.token != "" {
				request.Header.Set("Authorization", "Bearer "+tc.token)
			}
			result := httptest.NewRecorder()
			router.ServeHTTP(result, request)
			if result.Code != tc.want {
				t.Fatalf("got %d, want %d", result.Code, tc.want)
			}
		})
	}
}
