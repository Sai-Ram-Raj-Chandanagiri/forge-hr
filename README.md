# FORGE HR

> HR & Volunteer Management system for employee lifecycle, scheduling, attendance, and organizational structure.

## Overview

FORGE HR is a comprehensive human resources and volunteer management module designed for organizations that need to manage employee profiles, departmental structures, shift scheduling, and leave workflows. It provides a complete onboarding pipeline, skills tracking, and attendance monitoring with reporting capabilities. Built for nonprofits, community organizations, and small-to-mid-sized teams that rely on both paid staff and volunteers.

## Features

- **Employee & Volunteer Profiles** -- Create and manage detailed profiles with contact info, roles, employment type, and status
- **Department Management** -- Organize staff into departments with hierarchical reporting structures
- **Position Management** -- Define positions with descriptions, requirements, and salary bands
- **Shift Scheduling** -- Create, assign, and manage shifts with recurring schedule support
- **Attendance Tracking** -- Clock in/out, track hours worked, overtime, and generate timesheets
- **Leave Management** -- Full request/approve/reject workflow with leave type configuration and balance tracking
- **Onboarding Checklists** -- Define onboarding task templates and track completion per new hire
- **Skills Tracking** -- Catalog employee skills, certifications, and proficiency levels
- **Reports** -- Generate headcount, attendance, leave balance, and department summary reports

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | TypeScript + Express 4 |
| Database | PostgreSQL 16 + Prisma ORM |
| Frontend | React 19 + Vite 6 + MUI 6 |
| Container | Docker + Docker Compose |
| Auth | JWT (RS256) |
| Validation | Zod |

## Quick Start

### Using Docker Compose (Recommended)

```bash
cp .env.example .env
docker compose up --build
# App at http://localhost:4004
```

### Manual Setup

```bash
# Install dependencies
npm install

# Run database migrations
npx prisma migrate deploy

# Seed initial data (departments, positions, leave types)
npx prisma db seed

# Build the project
npm run build

# Start development server
npm run dev
# API at http://localhost:4004
```

## API Documentation

### Base URL: `http://localhost:4004/api/v1`

#### Health & Info

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check (public) |
| GET | `/api/v1/info` | Module metadata and version (public) |

#### Employees

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/employees` | List all employees (filterable by department, status, type) |
| POST | `/api/v1/employees` | Create a new employee/volunteer profile |
| GET | `/api/v1/employees/:id` | Get employee details by ID |
| PUT | `/api/v1/employees/:id` | Update employee profile |
| DELETE | `/api/v1/employees/:id` | Deactivate an employee (soft delete) |
| GET | `/api/v1/employees/:id/history` | Get employment history and changes |
| GET | `/api/v1/employees/search` | Search employees by name, skill, or department |

#### Departments

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/departments` | List all departments |
| POST | `/api/v1/departments` | Create a new department |
| GET | `/api/v1/departments/:id` | Get department details with member count |
| PUT | `/api/v1/departments/:id` | Update department info |
| DELETE | `/api/v1/departments/:id` | Remove a department |
| GET | `/api/v1/departments/:id/members` | List all members in a department |

#### Positions

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/positions` | List all positions |
| POST | `/api/v1/positions` | Create a new position |
| GET | `/api/v1/positions/:id` | Get position details |
| PUT | `/api/v1/positions/:id` | Update position info |
| DELETE | `/api/v1/positions/:id` | Remove a position |

#### Shifts & Scheduling

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/shifts` | List shifts (filterable by date range, department) |
| POST | `/api/v1/shifts` | Create a new shift |
| GET | `/api/v1/shifts/:id` | Get shift details |
| PUT | `/api/v1/shifts/:id` | Update shift details |
| DELETE | `/api/v1/shifts/:id` | Cancel a shift |
| POST | `/api/v1/shifts/:id/assign` | Assign an employee to a shift |
| DELETE | `/api/v1/shifts/:id/assign/:employeeId` | Remove an employee from a shift |
| GET | `/api/v1/shifts/schedule` | Get weekly/monthly schedule view |
| POST | `/api/v1/shifts/recurring` | Create a recurring shift pattern |

#### Attendance

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/attendance` | List attendance records (filterable by date, employee) |
| POST | `/api/v1/attendance/clock-in` | Clock in for current user |
| POST | `/api/v1/attendance/clock-out` | Clock out for current user |
| GET | `/api/v1/attendance/:employeeId` | Get attendance history for an employee |
| PUT | `/api/v1/attendance/:id` | Manually correct an attendance record |
| GET | `/api/v1/attendance/timesheet` | Generate timesheet for date range |
| GET | `/api/v1/attendance/summary` | Get attendance summary (hours, overtime, absences) |

#### Leave Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/leave/types` | List configured leave types |
| POST | `/api/v1/leave/types` | Create a new leave type |
| PUT | `/api/v1/leave/types/:id` | Update a leave type |
| GET | `/api/v1/leave/requests` | List leave requests (filterable by status, employee) |
| POST | `/api/v1/leave/requests` | Submit a new leave request |
| GET | `/api/v1/leave/requests/:id` | Get leave request details |
| PUT | `/api/v1/leave/requests/:id/approve` | Approve a leave request |
| PUT | `/api/v1/leave/requests/:id/reject` | Reject a leave request |
| DELETE | `/api/v1/leave/requests/:id` | Cancel a pending leave request |
| GET | `/api/v1/leave/balance/:employeeId` | Get leave balances for an employee |

#### Onboarding

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/onboarding/templates` | List onboarding checklist templates |
| POST | `/api/v1/onboarding/templates` | Create a new onboarding template |
| PUT | `/api/v1/onboarding/templates/:id` | Update a template |
| DELETE | `/api/v1/onboarding/templates/:id` | Remove a template |
| POST | `/api/v1/onboarding/assign` | Assign an onboarding checklist to an employee |
| GET | `/api/v1/onboarding/:employeeId` | Get onboarding progress for an employee |
| PUT | `/api/v1/onboarding/tasks/:taskId` | Mark an onboarding task complete/incomplete |

#### Skills

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/skills` | List all tracked skills/certifications |
| POST | `/api/v1/skills` | Create a new skill entry |
| PUT | `/api/v1/skills/:id` | Update skill details |
| DELETE | `/api/v1/skills/:id` | Remove a skill entry |
| POST | `/api/v1/employees/:id/skills` | Add a skill to an employee |
| DELETE | `/api/v1/employees/:id/skills/:skillId` | Remove a skill from an employee |
| GET | `/api/v1/skills/search` | Find employees by skill or certification |

#### Reports

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/reports/headcount` | Department headcount and breakdown |
| GET | `/api/v1/reports/attendance` | Attendance summary report |
| GET | `/api/v1/reports/leave` | Leave utilization report |
| GET | `/api/v1/reports/overtime` | Overtime hours report |
| GET | `/api/v1/reports/skills` | Skills distribution report |

### Authentication

All endpoints require a valid JWT in the `Authorization: Bearer <token>` header, except:

- `GET /health`
- `GET /api/v1/info`

Role-based access: `ADMIN` has full access, `MANAGER` can manage their department, `EMPLOYEE` can view own data and submit requests.

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `4004` |
| `NODE_ENV` | Environment (development/production) | `development` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://forge:forge@localhost:5432/forge_hr` |
| `JWT_SECRET` | JWT signing secret | -- |
| `JWT_ISSUER` | JWT issuer identifier | `forge-hr` |
| `JWT_EXPIRY` | Token expiration time | `24h` |
| `CORS_ORIGIN` | Allowed CORS origins (comma-separated) | `http://localhost:3000` |
| `LOG_LEVEL` | Logging level (debug/info/warn/error) | `info` |
| `TIMEZONE` | Default timezone for scheduling | `UTC` |

## Architecture

```
┌──────────────────────────────────────────────┐
│                React + MUI Frontend          │
│           (Vite dev server :5173)            │
└──────────────────┬───────────────────────────┘
                   │ HTTP / REST
┌──────────────────▼───────────────────────────┐
│              Express API Server              │
│                 (Port 4004)                  │
├──────────────────────────────────────────────┤
│  Middleware: Auth │ CORS │ Validation │ Logs │
├──────────────────────────────────────────────┤
│  Routes ──► Controllers ──► Services         │
│                                │              │
│                          Prisma ORM          │
└──────────────────────────────┬───────────────┘
                               │
                ┌──────────────▼──────────────┐
                │     PostgreSQL 16 Database   │
                │         (forge_hr)           │
                └─────────────────────────────┘
```

## Project Structure

```
forge-hr/
├── prisma/
│   ├── schema.prisma          # Data models
│   ├── migrations/            # Database migrations
│   └── seed.ts                # Seed data
├── src/
│   ├── index.ts               # Entry point
│   ├── app.ts                 # Express app setup
│   ├── config/                # Environment config
│   ├── middleware/
│   │   ├── auth.ts            # JWT authentication
│   │   ├── rbac.ts            # Role-based access control
│   │   └── validation.ts      # Request validation
│   ├── routes/
│   │   ├── employees.ts
│   │   ├── departments.ts
│   │   ├── positions.ts
│   │   ├── shifts.ts
│   │   ├── attendance.ts
│   │   ├── leave.ts
│   │   ├── onboarding.ts
│   │   ├── skills.ts
│   │   └── reports.ts
│   ├── controllers/           # Request handlers
│   ├── services/              # Business logic
│   ├── validators/            # Zod schemas
│   └── utils/                 # Helpers and utilities
├── client/                    # React frontend
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   ├── hooks/
│   │   └── api/
│   └── vite.config.ts
├── tests/
│   ├── unit/
│   └── integration/
├── Dockerfile
├── docker-compose.yml
├── .env.example
├── tsconfig.json
├── package.json
└── README.md
```

## Development

```bash
# Run unit tests
npm test

# Run tests with coverage
npm run test:coverage

# Run integration tests (requires database)
npm run test:integration

# Lint code
npm run lint

# Format code
npm run format

# Type check
npm run typecheck
```

## Deployment

```bash
docker build -t forge-hr .
docker run -p 4004:4004 --env-file .env forge-hr
```

## License

MIT
