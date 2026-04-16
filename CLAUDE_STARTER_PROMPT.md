# Claude Code Starter Prompt — FORGE HR & Volunteer Management

> Copy this entire file and paste it as the first message in a new Claude Code session.

---

## Context

You are building the **HR & Volunteer Management** module for the FORGE platform (Framework for Organisational Resource Governance and Efficiency). FORGE is a three-pillared marketplace and orchestration platform for NGOs and startups.

This module is an **independent, full-stack microservice** with:
- A TypeScript REST API backend (Express.js)
- A React 19 + Vite 6 + MUI 6 (Material UI) frontend dashboard
- Its own PostgreSQL 16 database (`forge_hr`)
- Docker containerization
- A2A protocol support for inter-module communication

The module manages employees, volunteers, departments, roles, attendance, leave requests, scheduling, onboarding checklists, and performance reviews. It provides a scheduling calendar for shift and event management, leave approval workflows, and department-level reporting.

## Hard Requirements

1. **Production-grade**: Proper error handling, structured logging, input validation (Zod), JWT auth, rate limiting, security headers (Helmet), CORS
2. **Polished, stunning UI**: Material UI 6 with custom theme, responsive layouts, dark/light mode toggle, professional design with consistent spacing, typography, and color usage
3. **Fully functional**: NO hardcoded stubs, NO dummy data generators, NO placeholder functions, NO TODO comments. Every endpoint and page must work end-to-end with real database queries and real UI interactions.
4. **Must build without errors**: Both `npm run build` (backend) and `npm run build` (client) must succeed with zero TypeScript errors and zero warnings treated as errors.
5. **Own configuration**: `.gitignore`, `.env.example`, `.prettierrc`, `eslint.config.mjs`, GitHub Actions CI workflow, `Dockerfile` + `docker-compose.yml`
6. **Proper documentation**: `README.md` with setup instructions, API endpoint reference, architecture overview, environment variables table

## Tech Stack

### Backend (root directory)
- **Runtime**: Node.js 20+
- **Language**: TypeScript 5.x (strict mode)
- **Framework**: Express.js 4.x
- **Database**: PostgreSQL 16 via Prisma ORM 6.x
- **Validation**: Zod 3.x
- **Auth**: jsonwebtoken, bcryptjs
- **Logging**: pino + pino-pretty
- **Security**: helmet, cors, express-rate-limit
- **HTTP Client**: axios (for A2A calls)
- **Build**: tsx (dev), tsup (production build)
- **Testing**: Vitest + supertest

### Frontend (`client/` directory)
- **React** 19
- **Vite** 6
- **MUI 6**: @mui/material, @mui/icons-material, @mui/x-date-pickers, @emotion/react, @emotion/styled
- **React Router** 7
- **TanStack Query** v5
- **Axios**
- **Recharts** (charts and reporting)
- **FullCalendar** (@fullcalendar/react, @fullcalendar/daygrid, @fullcalendar/timegrid, @fullcalendar/interaction, @fullcalendar/list) for scheduling calendar
- **date-fns** (date utilities)
- **notistack** (snackbar notifications)
- **react-hook-form** + @hookform/resolvers (form handling)

## What to Build

Read `CLAUDE_PLAN.md` in this directory for the complete blueprint including:
- Database schema (Prisma models)
- All API endpoints with request/response shapes
- Service layer and business logic rules
- Frontend pages and component hierarchy
- Test plan

Read `../CONVENTIONS.md` for shared patterns including:
- Standardized API response envelope format
- Error handling middleware pattern
- JWT auth middleware
- Pagination query parameters and response format
- Docker and docker-compose conventions
- A2A protocol endpoint format

## Implementation Order

1. **Project setup**: `npm init`, install all dependencies, configure `tsconfig.json`, `tsup.config.ts`, Vite config, ESLint, Prettier
2. **Database**: Prisma schema with all models, migrations (`npx prisma migrate dev`), seed script with realistic sample data
3. **Core infrastructure**: Express app setup, error handling middleware, auth middleware (JWT verify), validation middleware (Zod), request logging (pino), CORS, Helmet, rate limiter
4. **API routes**: Implement ALL endpoints from CLAUDE_PLAN.md — employees, volunteers, departments, roles, attendance, leave requests, scheduling/shifts, onboarding checklists, performance reviews, dashboard stats
5. **Frontend setup**: Vite + React + MUI, routing structure, MUI theme provider (light/dark), Axios instance with interceptors, TanStack Query provider
6. **Frontend pages**: Implement ALL pages from CLAUDE_PLAN.md — dashboard, employee list/detail/form, volunteer list/detail/form, department management, attendance tracker, leave request workflow, scheduling calendar (FullCalendar), onboarding checklists, performance reviews, settings
7. **Static serving**: Express serves the React production build from `client/dist/` at the root path `/`, API routes under `/api/v1/`
8. **Docker**: Multi-stage Dockerfile (build frontend, build backend, production image), `docker-compose.yml` with app + postgres services
9. **CI**: GitHub Actions workflow — lint, type-check, test, build
10. **Tests**: Integration tests for critical API endpoints (auth, CRUD flows, leave approval workflow), unit tests for service layer business logic
11. **README**: Complete documentation

## Build Verification

After implementation, verify everything builds and runs:

```bash
# Backend type-check and build
npx tsc --noEmit
npm run build

# Frontend build
cd client && npm run build && cd ..

# Prisma generate (should succeed without DB connection)
npx prisma generate

# Run tests
npm test

# Docker build
docker compose build
```

All commands must exit with code 0.

## Key Rules

- Follow the exact folder structure specified in CLAUDE_PLAN.md
- Use the standardized API response envelope from CONVENTIONS.md: `{ success: boolean, data?: T, error?: { code: string, message: string }, meta?: { page, limit, total, totalPages } }`
- JWT auth middleware on all protected routes; public routes explicitly marked
- Pagination on ALL list endpoints (query params: `page`, `limit`, `search`, `sortBy`, `sortOrder`)
- Zod validation schemas for every request body and query parameter
- Structured JSON logging with pino (request ID, method, path, status, duration)
- Global error handler catching all uncaught errors with proper status codes
- MUI theme: `primary=#2563eb`, `secondary=#7c3aed`, dark mode support with toggle
- TanStack Query v5 patterns: `isPending` (NOT `isLoading`), proper query keys, optimistic updates on mutations
- React Router 7 with lazy-loaded routes
- FullCalendar must be fully interactive: create, drag-to-reschedule, resize, click-to-edit shifts/events
- Leave request workflow: submit -> pending -> approved/rejected (with approver comments)
- All dates stored as UTC in the database, displayed in local timezone on the frontend
- Environment variables: `PORT=4004`, `DATABASE_URL=postgresql://...forge_hr`, `JWT_SECRET`, `NODE_ENV`

## Port & Database

- **API Port**: 4004
- **Database Name**: forge_hr
- **API Base Path**: `/api/v1`

Begin by reading `CLAUDE_PLAN.md` and `../CONVENTIONS.md`, then start building from step 1.
