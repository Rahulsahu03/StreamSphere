# Assessment 06 – FastAPI Recommendations
- **Objective**: Deterministic, explainable genre/history-based recommendations, new-user fallback, and viewing analytics.
- **Implementation**: `services/recommendations/app/engine.py`, `main.py`, `benchmark.py`.
- **Test**: `pytest services/recommendations/tests -c services/recommendations/pytest.ini -v`.
- **Limitations**: Operates on synthetic watch history passed by the core API without duplicating authoritative DB tables.
