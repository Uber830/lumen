"""Application configuration loaded from environment variables.

`Settings` is the single source of truth for what the backend needs at runtime: it
is created once by `get_settings()` and cached with `functools.lru_cache`. Every
secret is a `SecretStr`; the class does not validate the values, the helpers that
use them (db/session.py, core/tokens.py) check that they are usable.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

# The `.env` of the project lives next to the package, so it is found wherever the
# process was started from; the one of the working directory wins when it exists, so
# a developer can override a value without touching the file of the project.
ENV_FILE = (Path(__file__).resolve().parents[1] / ".env", ".env")

# A user-facing message (a developer reading the 503), so it says what to set.
# `app.core.errors` imports this module, so the error type is imported locally.
DATABASE_NOT_CONFIGURED_DETAIL = (
    "El servicio no está disponible: falta configurar la base de datos. "
    "Definí DATABASE_URL en backend/.env con la cadena de conexión de "
    "la base de datos de Postgres."
)


class Settings(BaseSettings):
    """Runtime configuration for the Lumen backend.

    Values come from the environment (or a .env file locally); the variable names
    mirror the keys declared in `backend/.env.example`.
    """

    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # -----------------------------------------------------------------------
    # Runtime environment
    # -----------------------------------------------------------------------
    environment: Literal["development", "staging", "production"] = "development"
    log_level: Literal["debug", "info", "warning", "error"] = "info"

    # -----------------------------------------------------------------------
    # CORS
    # -----------------------------------------------------------------------
    # Comma-separated list of allowed origins. 5174 is the port of the Lumen dev
    # server (see frontend/vite.config.ts), 5175 what Vite takes when 5174 is busy;
    # 8080 and 5173 are kept for the tools that default to them. `NoDecode` stops
    # pydantic-settings from JSON-parsing the variable: the validator splits it.
    cors_allowed_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: [
            "http://localhost:5174",
            "http://localhost:5175",
            "http://localhost:8080",
            "http://localhost:5173",
        ]
    )

    # -----------------------------------------------------------------------
    # Database (Postgres)
    # -----------------------------------------------------------------------
    # Direct connection string. In production use a transaction-mode pooler (the one
    # of the provider, or PgBouncer): a direct host usually accepts a limited number
    # of concurrent connections.
    database_url: str = ""
    # Optional override; when set it wins over database_url (tests use it to point
    # at a throwaway database).
    database_url_override: str | None = None
    database_pool_size: int = Field(default=10, ge=1, le=100)
    database_max_overflow: int = Field(default=10, ge=0, le=100)
    database_pool_timeout: int = Field(default=30, ge=1)
    database_echo: bool = False

    # -----------------------------------------------------------------------
    # The files
    # -----------------------------------------------------------------------
    # Where the files live: "local" (the disk of the server, the default for
    # development) or "azure" (a container of Azure Blob Storage). The disk of
    # an App Service is ephemeral, so a deployment that has to keep the files
    # uses a blob store. The destination is chosen by the adapter, not by the
    # callers: the routers and the catalog always speak the same keys.
    storage_provider: Literal["local", "azure"] = "local"

    # The account and the container of the blob store.
    azure_storage_account: str = ""
    azure_storage_container: str = "lumen"
    # The credentials of the account. Empty means the identity of the process:
    # the managed identity of the App Service in Azure, and the credentials of
    # the environment (or the Azure CLI) in a development machine.
    azure_storage_connection_string: SecretStr | None = None

    # -----------------------------------------------------------------------
    # The files of the catalog
    # -----------------------------------------------------------------------
    # Where the material lives while the platform has no object storage; a relative
    # path is resolved against the backend folder. The catalog stores only the key of
    # a file, so moving to a bucket later means changing the adapter in
    # `app/platform/storage.py` and pointing this setting at the new destination.
    platform_storage_dir: str = "var/materiales"

    # -----------------------------------------------------------------------
    # The files of the app
    # -----------------------------------------------------------------------
    # Where the files live: the disk of the server. A relative path is resolved
    # against the backend folder.
    uploads_dir: str = "var/archivos"

    # -----------------------------------------------------------------------
    # Auth (Phase 1)
    # -----------------------------------------------------------------------
    # Signs the access tokens this backend issues; it has to be the same in every
    # process that verifies them (the API and the frontend's server, when it reads the
    # cookie). The default is for local development: the startup refuses it elsewhere.
    jwt_secret: SecretStr = SecretStr("dev-only-insecure-jwt-secret-change-me")
    jwt_algorithm: str = "HS256"
    jwt_issuer: str = "lumen-api"
    jwt_audience: str = "lumen-frontend"
    access_token_ttl_seconds: int = Field(default=900, ge=60)  # 15 minutes
    refresh_token_ttl_seconds: int = Field(default=2_592_000, ge=300)  # 30 days
    # The domain the session cookies are set on. Empty means a host-only cookie,
    # right when the API and the frontend share a host (and in development, where
    # cookies ignore the port). Set it to ".example.com" for different subdomains, so
    # the frontend's server can read the cookie during SSR.
    cookie_domain: str = ""
    # Password hashing. Argon2id parameters; the defaults are tuned for
    # an interactive login on modest hardware.
    argon2_time_cost: int = Field(default=3, ge=1, le=10)
    argon2_memory_cost: int = Field(default=65_536, ge=8_192, le=1_048_576)
    argon2_parallelism: int = Field(default=4, ge=1, le=16)

    # -----------------------------------------------------------------------
    # Sign-in protection
    # -----------------------------------------------------------------------
    # Failed attempts allowed in the rate limit window, per email and per address.
    # The window and the threshold are separate so the limit can be tuned without a
    # redeploy.
    login_rate_limit_attempts: int = Field(default=5, ge=1, le=100)
    login_rate_limit_window_seconds: int = Field(default=60, ge=10, le=3600)
    # How many failed attempts lock the account, and for how long.
    login_lock_threshold: int = Field(default=10, ge=1, le=100)
    login_lock_minutes: int = Field(default=15, ge=1, le=1440)
    # The access code of the platform team: six digits that let the
    # Lumen team sign in without belonging to a school. The default is
    # for the development database only; the production check refuses
    # it.
    platform_access_code: str = "000000"

    # -----------------------------------------------------------------------
    # Derived helpers
    # -----------------------------------------------------------------------
    @field_validator("cors_allowed_origins", mode="before")
    @classmethod
    def _split_origins(cls, value: object) -> object:
        """Accept a comma-separated string as well as a real list."""
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("cors_allowed_origins")
    @classmethod
    def _refuse_the_wildcard(cls, value: list[str]) -> list[str]:
        """Refuse a wildcard origin: with credentials, Starlette reflects the wildcard
        back to whoever asked, and any site could read the authenticated responses
        of a signed-in user. Every origin has to be named."""
        if "*" in value:
            raise ValueError(
                "CORS_ALLOWED_ORIGINS cannot contain a wildcard: the API sends "
                "credentials, so each allowed origin has to be named explicitly."
            )
        return value

    @property
    def effective_database_url(self) -> str:
        """The Postgres URL the engine should use.

        Raises a 503 when the URL is missing, instead of letting asyncpg fail later
        with an opaque message. A bare `postgresql://` URL gets the async driver:
        SQLAlchemy would default to psycopg2, which is not installed.
        """
        url = self.database_url_override or self.database_url
        if not url:
            # Imported here: `app.core.errors` imports this module.
            from app.core.errors import ServiceUnavailableError

            raise ServiceUnavailableError(DATABASE_NOT_CONFIGURED_DETAIL)

        if url.startswith("postgresql://"):
            return url.replace("postgresql://", "postgresql+asyncpg://", 1)
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql+asyncpg://", 1)
        return url

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    def assert_production_secrets(self) -> None:
        """Fail fast if a deployment is running with weak secrets.

        Called from the application lifespan. It covers staging too: a staging
        deployment holds real accounts, and a token forged with the shipped default
        would be accepted there as well. The check is on the length, not only on the
        default prefix: a short custom secret is just as forgeable as the example one.
        """
        if self.environment == "development":
            return
        secret = self.jwt_secret.get_secret_value()
        if secret.startswith("dev-only-insecure") or len(secret) < 32:
            raise RuntimeError(
                "JWT_SECRET is missing, still holds the development default or is "
                "shorter than 32 characters. Set a strong random value before "
                f"running in {self.environment}."
            )
        if not self.database_url and not self.database_url_override:
            raise RuntimeError(f"DATABASE_URL is required in {self.environment}.")
        if self.platform_access_code == "000000" or len(self.platform_access_code) < 6:
            raise RuntimeError(
                "PLATFORM_ACCESS_CODE is missing, still holds the development "
                "default or is shorter than 6 characters. It is the access code "
                "of the platform team: set a random one before running in "
                f"{self.environment}."
            )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return the cached Settings instance: the .env file is read once per process."""
    return Settings()
