from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration, read from the environment or a local .env file."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Nivaas API"
    environment: str = "development"
    timezone: str = "Asia/Kolkata"

    database_url: str = "sqlite:///./nivaas.db"
    jwt_secret: str = "replace-this-secret-before-going-live"
    jwt_minutes: int = 60 * 12
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    sarvam_api_key: str | None = None
    sarvam_base_url: str = "https://api.sarvam.ai"
    sarvam_stt_model: str = "saarika:v2.5"
    sarvam_tts_model: str = "bulbul:v2"
    sarvam_tts_speaker: str = "anushka"

    # OpenAI powers Vaastu AI: the chat agent, listing drafts, smart search and voice fallback.
    openai_api_key: str | None = None
    openai_base_url: str = "https://api.openai.com/v1"
    openai_model: str = "gpt-6-luna"
    openai_transcribe_model: str = "gpt-4o-mini-transcribe"
    openai_reasoning_effort: str = "none"
    ai_max_steps: int = 8

    whatsapp_token: str | None = None
    whatsapp_phone_id: str | None = None
    whatsapp_verify_token: str = "nivaas-webhook"
    whatsapp_app_secret: str | None = None
    whatsapp_api_version: str = "v21.0"

    media_dir: str = "./media"
    max_image_mb: int = 12
    max_video_mb: int = 60

    seed_demo_data: bool = False
    # The single owner account created on a fresh database. Everyone else is added by the owner.
    owner_name: str = "Owner"
    owner_email: str = "owner@vaastu.app"
    owner_password: str | None = None


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
