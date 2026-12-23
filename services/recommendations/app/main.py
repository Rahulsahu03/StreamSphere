import os
from typing import List
from fastapi import Depends, FastAPI, Header, HTTPException, status
from pydantic import BaseModel, Field

from .engine import (
    ContentCandidate,
    RecommendationResponse,
    ViewingAnalyticsResponse,
    WatchHistoryItem,
    compute_recommendations,
    compute_viewing_analytics,
)

INTERNAL_SERVICE_SECRET = os.getenv(
    "INTERNAL_SERVICE_SECRET", "dev-internal-service-secret-32chars"
)


def verify_internal_secret(x_internal_service_key: str | None = Header(default=None)) -> None:
    if not x_internal_service_key or x_internal_service_key != INTERNAL_SERVICE_SECRET:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED", "message": "Invalid internal service key"},
        )


app = FastAPI(title="StreamSphere Recommendations & Analytics Service", version="1.0.0")


class RecommendationRequest(BaseModel):
    user_id: str = Field(..., min_length=1)
    catalog: List[ContentCandidate]
    history: List[WatchHistoryItem] = Field(default_factory=list)
    limit: int = Field(default=10, ge=1, le=50)


class AnalyticsRequest(BaseModel):
    history: List[WatchHistoryItem] = Field(default_factory=list)


@app.get("/health")
def health():
    return {"status": "ok", "service": "streamsphere-recommendations"}


@app.get("/ready")
def ready():
    return {"status": "ready"}


@app.post(
    "/api/v1/recommendations",
    response_model=RecommendationResponse,
    dependencies=[Depends(verify_internal_secret)],
)
def get_recommendations(req: RecommendationRequest):
    return compute_recommendations(req.catalog, req.history, req.limit)


@app.post(
    "/api/v1/analytics/viewing",
    response_model=ViewingAnalyticsResponse,
    dependencies=[Depends(verify_internal_secret)],
)
def get_viewing_analytics(req: AnalyticsRequest):
    return compute_viewing_analytics(req.history)
