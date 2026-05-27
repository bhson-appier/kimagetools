import os
from pathlib import Path

BASE_DIR = Path(__file__).parent.parent


class Config:
    SECRET_KEY: str = os.environ.get("SECRET_KEY", "change-me-in-production")
    MAX_CONTENT_LENGTH: int = 25 * 1024 * 1024  # 25 MB hard limit enforced by Flask
    UPLOAD_FOLDER: Path = BASE_DIR / "uploads"
    ALLOWED_EXTENSIONS: frozenset = frozenset({"jpg", "jpeg", "png", "webp"})
    ALLOWED_MIMETYPES: frozenset = frozenset({"image/jpeg", "image/jpg", "image/png", "image/webp"})
    FILE_TTL_SECONDS: int = 3600  # files older than 1 h are removed by cleanup worker
    RATELIMIT_STORAGE_URL: str = "memory://"
