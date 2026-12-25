from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    app_name: str = "Naveen Tech — AI Company Builder"
    database_url: str = "sqlite:///./ai_company_builder.db"
    llm_provider: str = "openai"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "qwen2.5-coder:7b"
    cors_origins: str = "http://localhost:5173"\n    api_access_key: str = ""
    max_task_budget_usd: float = 1.0
    default_employee_monthly_budget_usd: float = 5.0
    input_cost_per_million_tokens: float = 0.15
    output_cost_per_million_tokens: float = 0.60
    max_agent_output_tokens: int = 1800
    telegram_bot_token: str = ""
    telegram_chat_id: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    notification_email: str = ""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
