# Contributing to StreamSphere

## Branching & Workflow
1. Branch from `main` using `feat/<topic>`, `fix/<topic>`, or `docs/<topic>`.
2. Never commit `.env`, private keys, credentials, or real payment/personal data.
3. Run `npm run typecheck`, `npm run test:unit`, and Python `pytest` suites before opening a PR.

## Semantic Versioning
- `MAJOR.MINOR.PATCH` (e.g., `1.0.0`):
  - `MAJOR`: Breaking API `/api/v1` -> `/api/v2` or breaking metadata schema changes.
  - `MINOR`: New endpoints, roles, or non-breaking schema additions.
  - `PATCH`: Bug fixes, security patches, documentation updates.

## Metadata Schema Versioning
- `ContentMetadata.schemaVersion` tracks the metadata contract (`1.0.0`).
- Backward-compatible fields are optional; breaking changes require a migration script and version bump.

## Branch Protection Recommendations (GitHub Settings)
- Require pull request reviews (at least 1 approval) before merging to `main`.
- Require status checks (`node-lint-typecheck-test`, `python-services-test`, `docker-build-check`) to pass.
- Disallow force pushes and branch deletions on `main`.
