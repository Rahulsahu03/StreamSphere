from fastapi.testclient import TestClient
from app.main import app, INTERNAL_SERVICE_SECRET

client = TestClient(app)
HEADERS = {"X-Internal-Service-Key": INTERNAL_SERVICE_SECRET}

SAMPLE_CATALOG = [
    {"id": "c1", "title": "Neon Horizon", "category": "Sci-Fi Originals", "genres": ["Sci-Fi", "Action"], "view_count": 5000, "release_year": 2025, "days_since_published": 2},
    {"id": "c2", "title": "Cybernetic Drift", "category": "Sci-Fi Originals", "genres": ["Sci-Fi", "Thriller"], "view_count": 4200, "release_year": 2024, "days_since_published": 12},
    {"id": "c3", "title": "Laugh Track City", "category": "Comedy Specials", "genres": ["Comedy"], "view_count": 6000, "release_year": 2024, "days_since_published": 20},
]


def test_requires_internal_key():
    res = client.post("/api/v1/recommendations", json={"user_id": "u1", "catalog": SAMPLE_CATALOG, "history": []})
    assert res.status_code == 401


def test_new_user_fallback():
    res = client.post(
        "/api/v1/recommendations",
        headers=HEADERS,
        json={"user_id": "new-user", "catalog": SAMPLE_CATALOG, "history": [], "limit": 5},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["is_new_user_fallback"] is True
    assert len(data["recommendations"]) == 3


def test_personalized_genre_ranking_excludes_completed():
    history = [
        {"content_id": "c2", "genres": ["Sci-Fi", "Thriller"], "category": "Sci-Fi Originals", "watched_seconds": 6800, "duration_seconds": 6800, "completed": True}
    ]
    res = client.post(
        "/api/v1/recommendations",
        headers=HEADERS,
        json={"user_id": "u1", "catalog": SAMPLE_CATALOG, "history": history, "limit": 5},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["is_new_user_fallback"] is False
    ids = [r["content_id"] for r in data["recommendations"]]
    assert "c2" not in ids  # Completed item excluded
    assert ids[0] == "c1"    # Sci-Fi match ranked above Comedy


def test_viewing_analytics():
    history = [
        {"content_id": "c1", "genres": ["Sci-Fi"], "category": "Sci-Fi Originals", "watched_seconds": 3600, "duration_seconds": 3600, "completed": True},
        {"content_id": "c3", "genres": ["Comedy"], "category": "Comedy Specials", "watched_seconds": 1200, "duration_seconds": 3600, "completed": False},
    ]
    res = client.post("/api/v1/analytics/viewing", headers=HEADERS, json={"history": history})
    assert res.status_code == 200
    data = res.json()
    assert data["total_watch_events"] == 2
    assert data["total_watch_seconds"] == 4800
    assert data["overall_completion_rate"] == 0.5
    assert len(data["category_popularity"]) == 2
