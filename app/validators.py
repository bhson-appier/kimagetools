from pathlib import Path

from flask import current_app


def allowed_extension(filename: str) -> bool:
    suffix = Path(filename).suffix.lower().lstrip(".")
    return suffix in current_app.config["ALLOWED_EXTENSIONS"]


def allowed_mimetype(mimetype: str) -> bool:
    # strip charset params like "image/jpeg; charset=..."
    base = (mimetype or "").split(";")[0].strip()
    return base in current_app.config["ALLOWED_MIMETYPES"]
