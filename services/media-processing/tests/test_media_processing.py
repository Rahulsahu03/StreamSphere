import pytest
from fastapi.testclient import TestClient
from app.main import app, JOB_STORE
from app.config import settings

client = TestClient(app)
HEADERS = {"X-Internal-Service-Key": settings.INTERNAL_SERVICE_SECRET}


@pytest.fixture(autouse=True)
def clear_store():
    JOB_STORE.clear()


def test_health_endpoint():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_rejects_unauthorized_internal_call():
    res = client.post("/api/v1/probe", json={
        "relative_path": "masters/sample.mp4",
        "filename": "sample.mp4",
        "mime_type": "video/mp4",
        "file_size_bytes": 1024,
    })
    assert res.status_code == 401


def test_rejects_invalid_mime_type():
    res = client.post("/api/v1/probe", headers=HEADERS, json={
        "relative_path": "masters/evil.exe",
        "filename": "evil.exe",
        "mime_type": "application/x-msdownload",
        "file_size_bytes": 1024,
    })
    assert res.status_code == 422


def test_blocks_path_traversal():
    res = client.post("/api/v1/probe", headers=HEADERS, json={
        "relative_path": "../../etc/passwd.mp4",
        "filename": "passwd.mp4",
        "mime_type": "video/mp4",
        "file_size_bytes": 1024,
    })
    assert res.status_code == 400
    assert res.json()["detail"]["code"] == "PATH_TRAVERSAL_BLOCKED"


def test_process_idempotent_and_recovery():
    payload = {
        "job_id": "job-100",
        "idempotency_key": "idem-key-100",
        "asset_id": "asset-100",
        "source_relative_path": "masters/test.mp4",
        "filename": "test.mp4",
        "mime_type": "video/mp4",
        "file_size_bytes": 2048000,
        "simulate_failure": True,
    }
    fail_res = client.post("/api/v1/process", headers=HEADERS, json=payload)
    assert fail_res.status_code == 500

    # Retry with simulate_failure=False recovers cleanly
    payload["simulate_failure"] = False
    ok_res = client.post("/api/v1/process", headers=HEADERS, json=payload)
    assert ok_res.status_code == 200
    data = ok_res.json()
    assert data["status"] == "COMPLETED"
    assert len(data["renditions"]) == 3
    assert [r["quality"] for r in data["renditions"]] == ["360p", "720p", "1080p"]

    # Duplicate call returns cached idempotent result
    dup_res = client.post("/api/v1/process", headers=HEADERS, json=payload)
    assert dup_res.status_code == 200
    assert dup_res.json()["completed_at"] == data["completed_at"]
