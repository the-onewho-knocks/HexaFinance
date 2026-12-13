package handler

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httputil"
	"net/url"
	"regexp"
	"strings"

	"github.com/the-onewho-knocks/finance-Simulation/backend/pkg/utils"
)

var tickerPattern = regexp.MustCompile(`^[A-Z0-9][A-Z0-9.-]{0,14}$`)

type ResearchHandler struct {
	proxy *httputil.ReverseProxy
}

func NewResearchHandler(targetURL string) *ResearchHandler {
	target, err := url.Parse(targetURL)
	if err != nil || target.Host == "" || (target.Scheme != "http" && target.Scheme != "https") {
		return &ResearchHandler{}
	}
	return &ResearchHandler{
		proxy: httputil.NewSingleHostReverseProxy(target),
	}
}

func (h *ResearchHandler) Proxy(w http.ResponseWriter, r *http.Request) {
	if h.proxy == nil {
		http.Error(w, "research service unavailable", http.StatusServiceUnavailable)
		return
	}

	var request struct {
		Symbol       string `json:"symbol"`
		DeepAnalysis bool   `json:"deep_analysis"`
		UserID       string `json:"user_id,omitempty"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&request); err != nil {
		http.Error(w, "invalid research request", http.StatusBadRequest)
		return
	}
	request.Symbol = strings.ToUpper(strings.TrimSpace(request.Symbol))
	if !tickerPattern.MatchString(request.Symbol) {
		http.Error(w, "invalid stock symbol", http.StatusBadRequest)
		return
	}
	request.UserID = ""
	if header := r.Header.Get("Authorization"); header != "" {
		token, ok := strings.CutPrefix(header, "Bearer ")
		claims, err := utils.ValidateToken(token)
		if !ok || err != nil {
			http.Error(w, "invalid token", http.StatusUnauthorized)
			return
		}
		request.UserID = claims.UserID.String()
	}

	body, err := json.Marshal(request)
	if err != nil {
		http.Error(w, "could not forward research request", http.StatusInternalServerError)
		return
	}
	upstream := r.Clone(r.Context())
	upstream.Body = io.NopCloser(bytes.NewReader(body))
	upstream.ContentLength = int64(len(body))
	upstream.TransferEncoding = nil
	upstream.Header.Del("Authorization")
	upstream.Header.Del("Cookie")
	upstream.Header.Set("Content-Type", "application/json")
	h.proxy.ServeHTTP(w, upstream)
}
