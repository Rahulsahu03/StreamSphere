# Assessment 03 – Media Database
- **Objective**: PostgreSQL + Prisma schema with 25+ models, minor-unit pricing (`priceCents`), foreign keys, unique constraints, indexes, and transactions.
- **Implementation**: `packages/database/prisma/schema.prisma`, `packages/database/prisma/seed.ts`.
- **Test**: `npx --workspace=@streamsphere/database prisma validate`.
- **Limitations**: Local Windows host does not have live PostgreSQL started in this test run; migrations/seeding run via `docker compose up -d postgres && npm run db:migrate && npm run db:seed`.
