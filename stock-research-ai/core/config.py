
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

class Settings(BaseSettings):
    # LLMs
    gemini_api_key: str = ""
    groq_api_key: str = ""

    lmstudio_base_url: str = "http://127.0.0.1:1234/v1"
    lmstudio_chat_model: str = ""
    lmstudio_api_key: str = ""
    lmstudio_timeout_seconds: float = Field(30, gt=0)

    # Finance providers
    hexafinance_market_api_url: str = "http://127.0.0.1:8081"
    finnhub_api_key: str = ""
    fmp_api_key: str = ""
    polygon_api_key: str = ""
    sec_api_key: str = ""

    # Memory
    xtrace_api_key: str = ""
    xtrace_org_id: str = ""

    # Vector DB
    qdrant_url: str = "http://localhost:6333"
    qdrant_api_key: str = ""

    # PostgreSQL
    database_url: str = ""
    #redis
    redis_url: str = "redis://localhost:6379"


    # App
    app_host: str = "0.0.0.0"
    app_port: int = 8000
    debug: bool = False

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
