import os
from pathlib import Path

from sqlalchemy import Engine, create_engine, event

ROOT = Path(__file__).resolve().parents[2]


def db_path() -> Path:
    """The SQLite file. Tests and the end-to-end runs point SUPPORT_DB at their own."""
    return Path(os.environ.get("SUPPORT_DB") or ROOT / "data" / "support.db")


def make_engine(path: Path | None = None) -> Engine:
    path = path or db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}")

    @event.listens_for(engine, "connect")
    def _pragmas(dbapi_connection, _record):  # pragma: no cover - trivial
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.close()

    return engine
