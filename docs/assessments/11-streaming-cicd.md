# Assessment 11 – Streaming CI/CD
- **Objective**: GitHub Actions workflows for lint, typecheck, Node/Python tests, Prisma validation, dependency audit, Docker builds, staging deploy, and manually approved production release.
- **Implementation**: `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`.
- **Limitations**: Requires configuring `STAGING_HOST`, `PROD_HOST`, and SSH secrets in GitHub.
