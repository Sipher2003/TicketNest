from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_list_events_requires_authentication():
    response = client.get("/api/events")

    assert response.status_code == 401
