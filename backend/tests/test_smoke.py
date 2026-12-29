from fastapi.testclient import TestClient
from backend.app import app


def test_env_01_api_returns_json():
    response = TestClient(app).get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
