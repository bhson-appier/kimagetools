import logging
import threading
import time
from pathlib import Path

_log = logging.getLogger(__name__)


def start_cleanup_worker(upload_folder: Path, ttl_seconds: int, interval: int = 300) -> None:
    """Daemon thread that removes files in upload_folder older than ttl_seconds."""

    def _worker() -> None:
        while True:
            try:
                cutoff = time.time() - ttl_seconds
                for path in upload_folder.iterdir():
                    if path.is_file() and path.stat().st_mtime < cutoff:
                        path.unlink(missing_ok=True)
                        _log.debug("Removed expired upload: %s", path.name)
            except Exception:
                _log.exception("Cleanup cycle failed")
            time.sleep(interval)

    threading.Thread(target=_worker, daemon=True, name="upload-cleanup").start()
