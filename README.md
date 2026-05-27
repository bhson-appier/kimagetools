# kimagetools

Single-image optimization web app built with Flask and Pillow.

## Features

- Drag-and-drop upload with click-to-browse fallback
- Before / After preview panes with file metadata (size, dimensions, format)
- Scale up: 1.5×, 2×, 3×, or 4× via Pillow LANCZOS resampling
- Download button for the scaled result
- Accepts JPEG, PNG, and WebP — rejects everything else (SVG, GIF, …)
- 25 MB upload size limit (enforced client- and server-side)
- Rate limiting: 30 requests / minute per IP
- Auto-cleanup: uploaded files are deleted after 1 hour
- Pillow for all image I/O; OpenCV available as a dependency for future features
- Light and dark mode (follows system preference)

## Setup

```bash
uv sync
```

## Run

```bash
uv run kimagetools
```

Opens at **http://localhost:8000**

### Environment variables

| Variable | Default | Description |
|---|---|---|
| `HOST` | `0.0.0.0` | Bind address |
| `PORT` | `8000` | Listen port |
| `FLASK_DEBUG` | `1` | Set to `0` to disable debug mode |
| `SECRET_KEY` | *(insecure dev value)* | Flask secret key — **must be set in production** |

## API

### `POST /upload`

Upload an image for display. Returns JSON.

**Request:** `multipart/form-data` with a `file` field.

**Accepted formats:** JPEG, PNG, WebP (max 25 MB)

**Response `200`:**
```json
{
  "filename": "a3f2…c1.jpg",
  "width": 1920,
  "height": 1080,
  "size_bytes": 204800,
  "url": "/uploads/a3f2…c1.jpg"
}
```

**Error responses:** `400` missing file · `415` unsupported format · `422` corrupt image · `429` rate limit exceeded

---

### `POST /scale`

Scale a previously uploaded image.

**Request:** `application/json`
```json
{ "filename": "a3f2…c1.jpg", "factor": 2 }
```

`factor` must be `> 1.0` and `≤ 8.0`.

**Response `200`:** same shape as `/upload`

**Error responses:** `400` bad factor · `404` file not found (expired) · `429` rate limit exceeded

---

### `GET /uploads/<filename>`

Serve a previously uploaded or scaled file. Files expire after 1 hour.

## Project structure

```
kimagetools/
├── run.py                    # alternate entry point: python run.py
├── pyproject.toml
├── uv.lock
└── app/
    ├── __init__.py           # app factory, limiter init
    ├── cli.py                # uv script entry point (uv run kimagetools)
    ├── config.py             # all settings and tunables
    ├── validators.py         # extension + MIME type checks
    ├── cleanup.py            # daemon thread: removes files older than FILE_TTL_SECONDS
    ├── routes.py             # GET /  POST /upload  POST /scale  GET /uploads/<file>
    ├── templates/
    │   └── index.html        # drag-and-drop UI, controls bar, Before/After panes
    └── static/
        ├── css/style.css     # design tokens, light/dark mode, responsive grid
        └── js/upload.js      # drag-drop handler, upload fetch, scale fetch, download
```

## Configuration reference (`app/config.py`)

| Key | Default | Description |
|---|---|---|
| `MAX_CONTENT_LENGTH` | `26_214_400` (25 MB) | Hard upload size cap enforced by Flask |
| `UPLOAD_FOLDER` | `<project>/uploads/` | Temp directory for uploaded and scaled files |
| `ALLOWED_EXTENSIONS` | `jpg jpeg png webp` | Checked against filename suffix |
| `ALLOWED_MIMETYPES` | `image/jpeg image/jpg image/png image/webp` | Checked against `Content-Type` header |
| `FILE_TTL_SECONDS` | `3600` | Files older than this are removed by the cleanup worker |
| `RATELIMIT_STORAGE_URL` | `memory://` | Flask-Limiter backend — switch to Redis for multi-process deploys |
