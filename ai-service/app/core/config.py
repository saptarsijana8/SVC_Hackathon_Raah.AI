from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    ai_internal_token: str = ""
    # LLM is optional. Without a key, rule/ML based features still work and are labelled as such.
    llm_provider: str = ""  # "anthropic" | "openai_compatible" | "" (disabled)
    llm_api_key: str = ""
    llm_model: str = ""
    llm_base_url: str = ""  # for openai_compatible providers
    llm_timeout_s: float = 45.0
    max_resume_mb: int = 10


@lru_cache
def get_settings() -> Settings:
    return Settings()
