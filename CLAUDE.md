# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
uv sync                  # install / sync all dependencies into .venv
uv run kimagetools       # start dev server at http://localhost:8000
uv run pytest            # run tests
uv run pytest tests/path/to/test_file.py::test_name  # single test
uv run ruff check .      # lint
uv run ruff format .     # format
```

Port 5000 is taken by macOS AirPlay Receiver — the app runs on **8000** by default.

## Architecture

The app uses a Flask app-factory pattern. `create_app()` in `app/__init__.py` wires everything together: it reads config, creates the uploads directory, initialises Flask-Limiter, starts the background cleanup worker, and registers the single blueprint.

**Request flow for an upload:**
1. Browser POSTs `multipart/form-data` to `/upload`
2. `validators.py` checks extension and MIME type (server-side)
3. `routes.py` double-opens a `BytesIO` buffer — once for `Image.verify()` (which invalidates the object) and again for `Image.load()` — before saving with Pillow
4. A UUID-named file is written to `UPLOAD_FOLDER` and the JSON response includes its `/uploads/<name>` URL

**Scale flow:** `POST /scale` accepts `{ filename, factor }` JSON, path-traversal-guards the filename against `UPLOAD_FOLDER`, resizes with LANCZOS, and saves a new UUID file. It does **not** overwrite the original.

**Cleanup:** `cleanup.py` runs a daemon thread that sweeps `UPLOAD_FOLDER` every 5 minutes and unlinks files whose `mtime` is older than `FILE_TTL_SECONDS` (default 1 h).

**Rate limiting:** Flask-Limiter applies `30 per minute` per IP on `/upload` and `/scale` individually. The limiter is module-level in `app/__init__.py` (`limiter`) and imported into `routes.py` for the decorator.

**Client side:** `upload.js` is a vanilla-JS IIFE. Key gotcha: the "Choose file" `<label>` opens the file dialog via its `for=` attribute; the drop zone's click handler skips `fileInput.click()` when the click originates inside a `<label>` to avoid opening the dialog twice. MIME type `image/jpg` (non-standard, common on macOS) is explicitly allowed alongside `image/jpeg` on both client and server.

## Adding a new image operation

1. Add a route in `app/routes.py` following the pattern of `/scale` — read the source file from `UPLOAD_FOLDER`, process with Pillow (OpenCV is also available), write a new UUID file, return JSON with `filename / width / height / size_bytes / url`.
2. Add the trigger UI in `app/templates/index.html` inside `<section class="controls">`.
3. Wire the fetch call and result display in `app/static/js/upload.js`.
