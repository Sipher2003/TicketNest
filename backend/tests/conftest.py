import pytest


@pytest.fixture(autouse=True)
def isolate_database(tmp_path, monkeypatch):
    monkeypatch.setenv("TICKETNEST_DATABASE_PATH", str(tmp_path / "ticketnest.db"))
    monkeypatch.setenv("JWT_SECRET_KEY", "test-secret-key-for-ticketnest-only")
