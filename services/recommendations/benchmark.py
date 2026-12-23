import time
from app.engine import ContentCandidate, WatchHistoryItem, compute_recommendations

catalog = [
    ContentCandidate(id=f"c-{i}", title=f"Title {i}", category="Sci-Fi" if i % 2 == 0 else "Drama", genres=["Sci-Fi"] if i % 2 == 0 else ["Drama"], view_count=1000 + i * 50, days_since_published=i % 30)
    for i in range(100)
]
history = [WatchHistoryItem(content_id="c-0", genres=["Sci-Fi"], category="Sci-Fi", watched_seconds=3600, duration_seconds=3600, completed=True)]

start = time.perf_counter()
for _ in range(100):
    res = compute_recommendations(catalog, history, limit=10)
elapsed = time.perf_counter() - start
print(f"100 recommendation runs over 100 titles: {elapsed:.4f}s (top={res.recommendations[0].content_id})")
