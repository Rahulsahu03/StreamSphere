from collections import Counter, defaultdict
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class ContentCandidate(BaseModel):
    id: str
    title: str
    category: str
    genres: List[str] = Field(default_factory=list)
    view_count: int = 0
    release_year: int = 2024
    days_since_published: int = 30


class WatchHistoryItem(BaseModel):
    content_id: str
    genres: List[str] = Field(default_factory=list)
    category: str = ""
    watched_seconds: int = 0
    duration_seconds: int = 1
    completed: bool = False


class RecommendationItem(BaseModel):
    content_id: str
    title: str
    score: float
    reasons: List[str]


class RecommendationResponse(BaseModel):
    strategy: str
    is_new_user_fallback: bool
    recommendations: List[RecommendationItem]
    popular: List[RecommendationItem]
    recently_added: List[RecommendationItem]


class CategoryMetric(BaseModel):
    category: str
    watch_events: int
    total_watch_seconds: int
    completion_rate: float


class ViewingAnalyticsResponse(BaseModel):
    total_watch_events: int
    total_watch_seconds: int
    average_watch_seconds: float
    overall_completion_rate: float
    category_popularity: List[CategoryMetric]


def compute_recommendations(
    catalog: List[ContentCandidate],
    history: List[WatchHistoryItem],
    limit: int = 10,
) -> RecommendationResponse:
    """
    Deterministic, explainable recommendation engine.
    Weights:
      - Genre affinity from watch history (up to +50 pts)
      - Category affinity from watch history (up to +20 pts)
      - Popularity normalized log/linear score (up to +20 pts)
      - Recency boost for recently added titles (up to +10 pts)
    New-user fallback: ranks by popularity + recency when history is empty.
    """
    if not catalog:
        return RecommendationResponse(
            strategy="empty-catalog",
            is_new_user_fallback=True,
            recommendations=[],
            popular=[],
            recently_added=[],
        )

    max_views = max((c.view_count for c in catalog), default=1) or 1
    watched_ids = {h.content_id for h in history}
    completed_ids = {h.content_id for h in history if h.completed}

    # Popular ranking
    popular_sorted = sorted(catalog, key=lambda c: (-c.view_count, c.days_since_published, c.id))
    popular = [
        RecommendationItem(
            content_id=c.id,
            title=c.title,
            score=round((c.view_count / max_views) * 100.0, 2),
            reasons=[f"Popular ({c.view_count} views)"],
        )
        for c in popular_sorted[:limit]
    ]

    # Recently added ranking
    recent_sorted = sorted(catalog, key=lambda c: (c.days_since_published, -c.view_count, c.id))
    recently_added = [
        RecommendationItem(
            content_id=c.id,
            title=c.title,
            score=round(max(0.0, 100.0 - c.days_since_published), 2),
            reasons=[f"Added {c.days_since_published}d ago"],
        )
        for c in recent_sorted[:limit]
    ]

    # New-user cold start fallback
    if not history:
        fallback_items: List[RecommendationItem] = []
        for c in catalog:
            pop_score = (c.view_count / max_views) * 70.0
            recency_score = max(0.0, 30.0 - min(c.days_since_published, 30))
            total = round(pop_score + recency_score, 2)
            fallback_items.append(
                RecommendationItem(
                    content_id=c.id,
                    title=c.title,
                    score=total,
                    reasons=["New-user fallback: popular & recently added"],
                )
            )
        fallback_items.sort(key=lambda x: (-x.score, x.content_id))
        return RecommendationResponse(
            strategy="new-user-popularity-recency-fallback",
            is_new_user_fallback=True,
            recommendations=fallback_items[:limit],
            popular=popular,
            recently_added=recently_added,
        )

    # Build deterministic affinity profiles
    genre_weights: Counter[str] = Counter()
    category_weights: Counter[str] = Counter()
    for h in history:
        weight = 2 if h.completed else 1
        for g in h.genres:
            genre_weights[g.lower()] += weight
        if h.category:
            category_weights[h.category.lower()] += weight

    max_genre_w = max(genre_weights.values(), default=1) or 1
    max_cat_w = max(category_weights.values(), default=1) or 1

    scored: List[RecommendationItem] = []
    for c in catalog:
        if c.id in completed_ids:
            continue  # Exclude already completed titles from personalized recommendations

        reasons: List[str] = []
        genre_score = 0.0
        matched_genres = [g for g in c.genres if g.lower() in genre_weights]
        if matched_genres:
            raw_g = sum(genre_weights[g.lower()] for g in matched_genres) / (len(matched_genres) * max_genre_w)
            genre_score = raw_g * 50.0
            reasons.append(f"Matches your genres: {', '.join(matched_genres)}")

        cat_score = 0.0
        if c.category.lower() in category_weights:
            cat_score = (category_weights[c.category.lower()] / max_cat_w) * 20.0
            reasons.append(f"Matches category: {c.category}")

        pop_score = (c.view_count / max_views) * 20.0
        recency_score = max(0.0, 10.0 - min(c.days_since_published, 10))

        # Slight boost if started but not completed (continue watching affinity)
        in_progress_boost = 5.0 if c.id in watched_ids else 0.0
        if in_progress_boost > 0:
            reasons.append("Continue watching in progress")

        if not reasons:
            reasons.append("Trending in catalog")

        total = round(genre_score + cat_score + pop_score + recency_score + in_progress_boost, 2)
        scored.append(
            RecommendationItem(
                content_id=c.id,
                title=c.title,
                score=total,
                reasons=reasons,
            )
        )

    scored.sort(key=lambda x: (-x.score, x.content_id))
    return RecommendationResponse(
        strategy="deterministic-genre-history-hybrid",
        is_new_user_fallback=False,
        recommendations=scored[:limit],
        popular=popular,
        recently_added=recently_added,
    )


def compute_viewing_analytics(history: List[WatchHistoryItem]) -> ViewingAnalyticsResponse:
    if not history:
        return ViewingAnalyticsResponse(
            total_watch_events=0,
            total_watch_seconds=0,
            average_watch_seconds=0.0,
            overall_completion_rate=0.0,
            category_popularity=[],
        )

    total_events = len(history)
    total_seconds = sum(max(0, h.watched_seconds) for h in history)
    completed_count = sum(1 for h in history if h.completed)

    cat_stats: Dict[str, dict] = defaultdict(lambda: {"events": 0, "seconds": 0, "completed": 0})
    for h in history:
        cat = h.category or "Uncategorized"
        cat_stats[cat]["events"] += 1
        cat_stats[cat]["seconds"] += max(0, h.watched_seconds)
        if h.completed:
            cat_stats[cat]["completed"] += 1

    category_metrics = [
        CategoryMetric(
            category=cat,
            watch_events=data["events"],
            total_watch_seconds=data["seconds"],
            completion_rate=round(data["completed"] / data["events"], 4),
        )
        for cat, data in cat_stats.items()
    ]
    category_metrics.sort(key=lambda m: (-m.watch_events, -m.total_watch_seconds, m.category))

    return ViewingAnalyticsResponse(
        total_watch_events=total_events,
        total_watch_seconds=total_seconds,
        average_watch_seconds=round(total_seconds / total_events, 2),
        overall_completion_rate=round(completed_count / total_events, 4),
        category_popularity=category_metrics,
    )
