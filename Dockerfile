FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ENV VITE_API_URL=/api
RUN npm run build

FROM golang:1.25-bookworm AS backend
WORKDIR /build
COPY go.mod go.sum ./
RUN go mod download
COPY backend/ ./backend/
RUN CGO_ENABLED=0 go build -trimpath -o /hexafinance ./backend/cmd

FROM python:3.14-slim-bookworm
WORKDIR /app/research
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    APP_HOST=0.0.0.0 \
    APP_STATIC_DIR=/app/frontend
COPY stock-research-ai/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY stock-research-ai/ ./
COPY --from=frontend /build/dist /app/frontend
COPY --from=backend /hexafinance /usr/local/bin/hexafinance
COPY deploy/start.sh /app/start.sh
RUN mkdir -p logs && chown 10001:10001 logs
USER 10001:10001
ENTRYPOINT ["/bin/bash", "/app/start.sh"]
