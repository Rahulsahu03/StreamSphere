import time
from fastapi.testclient import TestClient
from app.main import app
from app.config import settings

client = TestClient(app)
HEADERS = {"X-Internal-Service-Key": settings.INTERNAL_SERVICE_SECRET}


def run_benchmark(iterations: int = 10):
    start = time.perf_counter()
    for i in range(iterations):
        res = client.post("/api/v1/process", headers=HEADERS, json={
            "job_id": f"bench-{i}",
            "idempotency_key": f"bench-idem-{i}",
            "asset_id": f"bench-asset-{i}",
            "source_relative_path": f"masters/bench-{i}.mp4",
            "filename": "bench.mp4",
            "mime_type": "video/mp4",
            "file_size_bytes": 1048576,
        })
        assert res.status_code == 200
    elapsed = time.perf_counter() - start
    print(f"Processed {iterations} jobs in {elapsed:.3f}s ({iterations/elapsed:.1f} jobs/sec)")


if __name__ == "__main__":
    run_benchmark()
