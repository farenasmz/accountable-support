import pytest
from fastapi.testclient import TestClient

from support.db import make_engine
from support.main import create_app


@pytest.fixture
def engine(tmp_path):
    return make_engine(tmp_path / "test.db")


@pytest.fixture
def client(engine):
    # Entering the client runs the app's startup, which seeds the empty database.
    with TestClient(create_app(engine)) as test_client:
        yield test_client
