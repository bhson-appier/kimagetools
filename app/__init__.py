from flask import Flask
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from .config import Config

limiter = Limiter(key_func=get_remote_address, default_limits=[])


def create_app(config_class: type = Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_class)

    upload_folder = app.config["UPLOAD_FOLDER"]
    upload_folder.mkdir(parents=True, exist_ok=True)

    limiter.init_app(app)

    from .cleanup import start_cleanup_worker
    start_cleanup_worker(upload_folder, app.config["FILE_TTL_SECONDS"])

    from .routes import bp
    app.register_blueprint(bp)

    return app
