import io
import uuid
from pathlib import Path

from flask import Blueprint, current_app, jsonify, render_template, request, send_from_directory
from PIL import Image, UnidentifiedImageError

from . import limiter
from .validators import allowed_extension, allowed_mimetype

bp = Blueprint("main", __name__)

_PILLOW_FORMAT: dict[str, str] = {
    "jpg": "JPEG",
    "jpeg": "JPEG",
    "png": "PNG",
    "webp": "WEBP",
}


@bp.route("/")
def index():
    return render_template("index.html")


@bp.route("/upload", methods=["POST"])
@limiter.limit("30 per minute")
def upload():
    if "file" not in request.files:
        return jsonify(error="No file field in request"), 400

    file = request.files["file"]
    if not file.filename:
        return jsonify(error="No file selected"), 400

    if not allowed_extension(file.filename):
        return jsonify(error="Unsupported format. Upload JPEG, PNG, or WebP only."), 415

    if not allowed_mimetype(file.mimetype):
        return jsonify(error="MIME type not allowed"), 415

    data = file.read()

    try:
        # verify() invalidates the image object, so re-open from the buffer
        Image.open(io.BytesIO(data)).verify()
        img = Image.open(io.BytesIO(data))
        img.load()
    except (UnidentifiedImageError, Exception):
        return jsonify(error="File is not a valid image"), 422

    ext = Path(file.filename).suffix.lower().lstrip(".")
    out_name = f"{uuid.uuid4().hex}.{ext}"
    out_path: Path = current_app.config["UPLOAD_FOLDER"] / out_name
    img.save(out_path, format=_PILLOW_FORMAT.get(ext, "JPEG"))

    return jsonify(
        filename=out_name,
        width=img.width,
        height=img.height,
        size_bytes=out_path.stat().st_size,
        url=f"/uploads/{out_name}",
    )


@bp.route("/scale", methods=["POST"])
@limiter.limit("30 per minute")
def scale():
    body = request.get_json(force=True, silent=True) or {}
    filename = body.get("filename", "")
    try:
        factor = float(body.get("factor", 2.0))
    except (TypeError, ValueError):
        return jsonify(error="Invalid scale factor"), 400

    if not (1.0 < factor <= 8.0):
        return jsonify(error="Scale factor must be between 1.0 and 8.0"), 400

    upload_folder: Path = current_app.config["UPLOAD_FOLDER"]
    src_path = (upload_folder / filename).resolve()

    if not src_path.is_relative_to(upload_folder.resolve()):
        return jsonify(error="Invalid filename"), 400
    if not src_path.is_file():
        return jsonify(error="File not found — upload it again"), 404

    img = Image.open(src_path)
    scaled = img.resize(
        (int(img.width * factor), int(img.height * factor)),
        Image.LANCZOS,
    )

    ext = src_path.suffix.lower().lstrip(".")
    out_name = f"{uuid.uuid4().hex}.{ext}"
    out_path = upload_folder / out_name
    scaled.save(out_path, format=_PILLOW_FORMAT.get(ext, "JPEG"))

    return jsonify(
        filename=out_name,
        width=scaled.width,
        height=scaled.height,
        size_bytes=out_path.stat().st_size,
        url=f"/uploads/{out_name}",
    )


@bp.route("/uploads/<path:filename>")
def serve_upload(filename: str):
    return send_from_directory(current_app.config["UPLOAD_FOLDER"], filename)
