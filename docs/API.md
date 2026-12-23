# StreamSphere API Documentation

- **Interactive Swagger UI**: `http://localhost:4000/api/v1/docs`
- **OpenAPI 3.0.3 JSON**: `http://localhost:4000/api/v1/openapi.json` (defined in `apps/api/src/openapi.ts`)
- **Postman Collection**: [streamsphere.postman_collection.json](api/streamsphere.postman_collection.json)
- **Postman Environment**: [streamsphere.postman_environment.json](api/streamsphere.postman_environment.json)

All endpoints return consistent error payloads with `error.code`, `error.message`, and `error.requestId` (`X-Request-Id` header).
