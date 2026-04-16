# FORGE HR & Volunteer Management — Implementation Plan

> Module #4 of the FORGE Modules Suite
> Port: 4004 | Database: forge_hr | Language: TypeScript (Express.js 5)

---

## 1. Module Overview

The HR & Volunteer Management module provides a comprehensive people management solution for NGOs and startups deployed on the FORGE platform. It handles the full employee and volunteer lifecycle: onboarding, daily attendance tracking, shift scheduling, leave management, skills tracking, and workforce reporting.

### Core Capabilities

| Domain | What It Does |
|--------|-------------|
| **Employee/Volunteer Profiles** | Full profile management with role, department, position, manager hierarchy |
| **Department & Position Hierarchy** | Nested department tree, positions with salary bands per department |
| **Shift Scheduling** | Create shifts, assign employees, calendar view (week/month), capacity tracking |
| **Attendance Tracking** | Check-in/check-out, automatic hours calculation, late detection, overtime |
| **Leave Management** | Leave types, balances, request/approve/reject workflow, auto-deduction |
| **Onboarding** | Template-based checklists, task-by-task progress tracking per employee |
| **Skills & Certifications** | Skill catalog, proficiency levels, expiry alerts for certifications |
| **Documents** | Upload and manage employee documents (resume, ID, contracts, certificates) |
| **Reports & Dashboard** | Headcount, attendance rates, leave summaries, turnover, skills matrix |

### Key Business Rules

1. **Leave balance auto-management**: Approved leave deducts from balance; cancellation/rejection restores it. Pending leave is tracked in `pendingDays`.
2. **Leave day calculation**: Excludes weekends (Sat/Sun). Holiday exclusion is configurable.
3. **Attendance auto-calculation**: `hoursWorked` computed from `checkIn`/`checkOut` timestamps.
4. **Late detection**: Employee is marked `late` if checkIn is >15 minutes after their shift's start time (or 09:00 default).
5. **Overtime**: Any `hoursWorked` exceeding 8.0 hours generates `overtimeHours = hoursWorked - 8`.
6. **Org chart**: Built from the `managerId` self-referencing FK on Employee. `GET /employees/:id/direct-reports` returns the subtree.
7. **Onboarding progress**: Each task in the JSON array has a `completedAt` timestamp. Completion percentage = completed tasks / total tasks.
8. **Annual carry-forward**: On year rollover, unused leave balance (up to a configurable max) carries forward to the new year's `carryForward` field.
9. **Certification expiry alerts**: Skills with `expiryDate` within 30 days are flagged in dashboard and reports.
10. **Soft deletes**: Employees are never physically deleted; termination sets `deletedAt` and `status = terminated`.

---

## 2. Prisma Schema

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─── Enums ─────────────────────────────────────────────────────────

enum EmployeeType {
  FULL_TIME
  PART_TIME
  CONTRACT
  INTERN
  VOLUNTEER
}

enum EmployeeStatus {
  ACTIVE
  ON_LEAVE
  TERMINATED
  SUSPENDED
}

enum Gender {
  MALE
  FEMALE
  NON_BINARY
  PREFER_NOT_TO_SAY
}

enum SalaryFrequency {
  HOURLY
  MONTHLY
  ANNUALLY
}

enum ShiftStatus {
  SCHEDULED
  IN_PROGRESS
  COMPLETED
  CANCELLED
}

enum ShiftAssignmentStatus {
  ASSIGNED
  CONFIRMED
  DECLINED
  NO_SHOW
  COMPLETED
}

enum AttendanceStatus {
  PRESENT
  ABSENT
  LATE
  HALF_DAY
  HOLIDAY
  WEEKEND
}

enum LeaveRequestStatus {
  PENDING
  APPROVED
  REJECTED
  CANCELLED
}

enum OnboardingStatus {
  NOT_STARTED
  IN_PROGRESS
  COMPLETED
}

enum SkillProficiency {
  BEGINNER
  INTERMEDIATE
  ADVANCED
  EXPERT
}

enum DocumentType {
  RESUME
  ID_PROOF
  CONTRACT
  CERTIFICATE
  OTHER
}

// ─── Models ────────────────────────────────────────────────────────

model Employee {
  id                    String           @id @default(uuid())
  firstName             String           @map("first_name")
  lastName              String           @map("last_name")
  email                 String           @unique
  phone                 String?
  type                  EmployeeType     @default(FULL_TIME)
  status                EmployeeStatus   @default(ACTIVE)
  employeeId            String           @unique @map("employee_id")
  departmentId          String?          @map("department_id")
  positionId            String?          @map("position_id")
  managerId             String?          @map("manager_id")
  dateOfBirth           DateTime?        @map("date_of_birth")
  gender                Gender?
  address               String?
  city                  String?
  state                 String?
  country               String?
  emergencyContactName  String?          @map("emergency_contact_name")
  emergencyContactPhone String?          @map("emergency_contact_phone")
  hireDate              DateTime         @default(now()) @map("hire_date")
  terminationDate       DateTime?        @map("termination_date")
  avatarUrl             String?          @map("avatar_url")
  bio                   String?
  salary                Decimal?         @db.Decimal(12, 2)
  salaryFrequency       SalaryFrequency? @map("salary_frequency")
  tags                  String[]         @default([])
  createdAt             DateTime         @default(now()) @map("created_at")
  updatedAt             DateTime         @updatedAt @map("updated_at")
  deletedAt             DateTime?        @map("deleted_at")

  // Relations
  department          Department?          @relation(fields: [departmentId], references: [id])
  position            Position?            @relation(fields: [positionId], references: [id])
  manager             Employee?            @relation("ManagerReports", fields: [managerId], references: [id])
  directReports       Employee[]           @relation("ManagerReports")
  shiftAssignments    ShiftAssignment[]
  attendanceRecords   Attendance[]
  leaveBalances       LeaveBalance[]
  leaveRequests       LeaveRequest[]
  onboardingProgress  OnboardingProgress[]
  employeeSkills      EmployeeSkill[]
  documents           Document[]
  shiftsAssigned      Shift[]              @relation("ShiftAssignee")
  shiftsCreated       Shift[]              @relation("ShiftCreator")
  attendanceApprovals Attendance[]         @relation("AttendanceApprover")
  leaveReviews        LeaveRequest[]       @relation("LeaveReviewer")
  documentsUploaded   Document[]           @relation("DocumentUploader")

  @@index([departmentId])
  @@index([positionId])
  @@index([managerId])
  @@index([status])
  @@index([type])
  @@index([email])
  @@index([employeeId])
  @@index([deletedAt])
  @@map("employees")
}

model Department {
  id          String   @id @default(uuid())
  name        String
  code        String   @unique
  description String?
  parentId    String?  @map("parent_id")
  headId      String?  @map("head_id")
  isActive    Boolean  @default(true) @map("is_active")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  // Relations
  parent      Department?  @relation("DepartmentHierarchy", fields: [parentId], references: [id])
  children    Department[] @relation("DepartmentHierarchy")
  employees   Employee[]
  positions   Position[]
  shifts      Shift[]
  onboardingTemplates OnboardingTemplate[] @relation("DepartmentTemplates")

  @@index([parentId])
  @@index([code])
  @@map("departments")
}

model Position {
  id           String   @id @default(uuid())
  title        String
  departmentId String   @map("department_id")
  description  String?
  level        Int      @default(1)
  minSalary    Decimal? @map("min_salary") @db.Decimal(12, 2)
  maxSalary    Decimal? @map("max_salary") @db.Decimal(12, 2)
  isActive     Boolean  @default(true) @map("is_active")
  createdAt    DateTime @default(now()) @map("created_at")
  updatedAt    DateTime @updatedAt @map("updated_at")

  // Relations
  department          Department           @relation(fields: [departmentId], references: [id])
  employees           Employee[]
  onboardingTemplates OnboardingTemplate[] @relation("PositionTemplates")

  @@index([departmentId])
  @@map("positions")
}

model Shift {
  id           String      @id @default(uuid())
  name         String
  date         DateTime    @db.Date
  startTime    DateTime    @map("start_time")
  endTime      DateTime    @map("end_time")
  departmentId String?     @map("department_id")
  assigneeId   String?     @map("assignee_id")
  status       ShiftStatus @default(SCHEDULED)
  notes        String?
  capacity     Int         @default(1)
  filledCount  Int         @default(0) @map("filled_count")
  createdById  String      @map("created_by_id")
  createdAt    DateTime    @default(now()) @map("created_at")
  updatedAt    DateTime    @updatedAt @map("updated_at")

  // Relations
  department  Department?       @relation(fields: [departmentId], references: [id])
  assignee    Employee?         @relation("ShiftAssignee", fields: [assigneeId], references: [id])
  createdBy   Employee          @relation("ShiftCreator", fields: [createdById], references: [id])
  assignments ShiftAssignment[]

  @@index([date])
  @@index([departmentId])
  @@index([assigneeId])
  @@index([status])
  @@map("shifts")
}

model ShiftAssignment {
  id          String                @id @default(uuid())
  shiftId     String                @map("shift_id")
  employeeId  String                @map("employee_id")
  status      ShiftAssignmentStatus @default(ASSIGNED)
  confirmedAt DateTime?             @map("confirmed_at")
  createdAt   DateTime              @default(now()) @map("created_at")

  // Relations
  shift    Shift    @relation(fields: [shiftId], references: [id], onDelete: Cascade)
  employee Employee @relation(fields: [employeeId], references: [id])

  @@unique([shiftId, employeeId])
  @@index([shiftId])
  @@index([employeeId])
  @@map("shift_assignments")
}

model Attendance {
  id            String           @id @default(uuid())
  employeeId    String           @map("employee_id")
  date          DateTime         @db.Date
  checkIn       DateTime         @map("check_in")
  checkOut      DateTime?        @map("check_out")
  status        AttendanceStatus @default(PRESENT)
  hoursWorked   Decimal?         @map("hours_worked") @db.Decimal(5, 2)
  overtimeHours Decimal          @default(0) @map("overtime_hours") @db.Decimal(5, 2)
  notes         String?
  approvedById  String?          @map("approved_by_id")
  createdAt     DateTime         @default(now()) @map("created_at")
  updatedAt     DateTime         @updatedAt @map("updated_at")

  // Relations
  employee   Employee  @relation(fields: [employeeId], references: [id])
  approvedBy Employee? @relation("AttendanceApprover", fields: [approvedById], references: [id])

  @@unique([employeeId, date])
  @@index([employeeId])
  @@index([date])
  @@index([status])
  @@map("attendance")
}

model LeaveType {
  id          String   @id @default(uuid())
  name        String
  code        String   @unique
  description String?
  defaultDays Int      @default(0) @map("default_days")
  isPaid      Boolean  @default(true) @map("is_paid")
  isActive    Boolean  @default(true) @map("is_active")
  color       String?  @default("#3b82f6")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  // Relations
  leaveBalances LeaveBalance[]
  leaveRequests LeaveRequest[]

  @@map("leave_types")
}

model LeaveBalance {
  id           String   @id @default(uuid())
  employeeId   String   @map("employee_id")
  leaveTypeId  String   @map("leave_type_id")
  year         Int
  totalDays    Decimal  @map("total_days") @db.Decimal(5, 1)
  usedDays     Decimal  @default(0) @map("used_days") @db.Decimal(5, 1)
  pendingDays  Decimal  @default(0) @map("pending_days") @db.Decimal(5, 1)
  carryForward Decimal  @default(0) @map("carry_forward") @db.Decimal(5, 1)
  createdAt    DateTime @default(now()) @map("created_at")
  updatedAt    DateTime @updatedAt @map("updated_at")

  // Relations
  employee  Employee  @relation(fields: [employeeId], references: [id])
  leaveType LeaveType @relation(fields: [leaveTypeId], references: [id])

  @@unique([employeeId, leaveTypeId, year])
  @@index([employeeId])
  @@index([leaveTypeId])
  @@index([year])
  @@map("leave_balances")
}

model LeaveRequest {
  id           String             @id @default(uuid())
  employeeId   String             @map("employee_id")
  leaveTypeId  String             @map("leave_type_id")
  startDate    DateTime           @map("start_date") @db.Date
  endDate      DateTime           @map("end_date") @db.Date
  days         Decimal            @db.Decimal(5, 1)
  reason       String?
  status       LeaveRequestStatus @default(PENDING)
  reviewedById String?            @map("reviewed_by_id")
  reviewedAt   DateTime?          @map("reviewed_at")
  reviewNotes  String?            @map("review_notes")
  createdAt    DateTime           @default(now()) @map("created_at")
  updatedAt    DateTime           @updatedAt @map("updated_at")

  // Relations
  employee   Employee  @relation(fields: [employeeId], references: [id])
  leaveType  LeaveType @relation(fields: [leaveTypeId], references: [id])
  reviewedBy Employee? @relation("LeaveReviewer", fields: [reviewedById], references: [id])

  @@index([employeeId])
  @@index([leaveTypeId])
  @@index([status])
  @@index([startDate, endDate])
  @@map("leave_requests")
}

model OnboardingTemplate {
  id           String   @id @default(uuid())
  name         String
  description  String?
  positionId   String?  @map("position_id")
  departmentId String?  @map("department_id")
  tasks        Json     @default("[]")
  isActive     Boolean  @default(true) @map("is_active")
  createdAt    DateTime @default(now()) @map("created_at")
  updatedAt    DateTime @updatedAt @map("updated_at")

  // Relations
  position   Position?            @relation("PositionTemplates", fields: [positionId], references: [id])
  department Department?          @relation("DepartmentTemplates", fields: [departmentId], references: [id])
  progress   OnboardingProgress[]

  @@index([positionId])
  @@index([departmentId])
  @@map("onboarding_templates")
}

model OnboardingProgress {
  id          String           @id @default(uuid())
  employeeId  String           @map("employee_id")
  templateId  String           @map("template_id")
  status      OnboardingStatus @default(NOT_STARTED)
  startedAt   DateTime?        @map("started_at")
  completedAt DateTime?        @map("completed_at")
  tasks       Json             @default("[]")
  createdAt   DateTime         @default(now()) @map("created_at")
  updatedAt   DateTime         @updatedAt @map("updated_at")

  // Relations
  employee Employee           @relation(fields: [employeeId], references: [id])
  template OnboardingTemplate @relation(fields: [templateId], references: [id])

  @@index([employeeId])
  @@index([templateId])
  @@index([status])
  @@map("onboarding_progress")
}

model Skill {
  id          String   @id @default(uuid())
  name        String
  category    String?
  description String?
  createdAt   DateTime @default(now()) @map("created_at")

  // Relations
  employeeSkills EmployeeSkill[]

  @@map("skills")
}

model EmployeeSkill {
  id             String           @id @default(uuid())
  employeeId     String           @map("employee_id")
  skillId        String           @map("skill_id")
  proficiency    SkillProficiency @default(BEGINNER)
  certifiedDate  DateTime?        @map("certified_date")
  expiryDate     DateTime?        @map("expiry_date")
  certificateUrl String?          @map("certificate_url")
  createdAt      DateTime         @default(now()) @map("created_at")
  updatedAt      DateTime         @updatedAt @map("updated_at")

  // Relations
  employee Employee @relation(fields: [employeeId], references: [id])
  skill    Skill    @relation(fields: [skillId], references: [id])

  @@unique([employeeId, skillId])
  @@index([employeeId])
  @@index([skillId])
  @@map("employee_skills")
}

model Document {
  id           String       @id @default(uuid())
  employeeId   String       @map("employee_id")
  name         String
  type         DocumentType @default(OTHER)
  fileUrl      String       @map("file_url")
  uploadedById String       @map("uploaded_by_id")
  createdAt    DateTime     @default(now()) @map("created_at")

  // Relations
  employee   Employee @relation(fields: [employeeId], references: [id])
  uploadedBy Employee @relation("DocumentUploader", fields: [uploadedById], references: [id])

  @@index([employeeId])
  @@index([type])
  @@map("documents")
}

model ActivityLog {
  id            String   @id @default(uuid())
  entityType    String   @map("entity_type")
  entityId      String   @map("entity_id")
  action        String
  changes       Json?
  performedById String   @map("performed_by_id")
  createdAt     DateTime @default(now()) @map("created_at")

  @@index([entityType, entityId])
  @@index([performedById])
  @@index([createdAt])
  @@map("activity_logs")
}
```

### JSON Field Schemas

**OnboardingTemplate.tasks** (array of task definitions):
```json
[
  {
    "title": "Complete tax forms",
    "description": "Fill out W-4 and state tax withholding forms",
    "category": "Paperwork",
    "requiredBy": "day_3",
    "assignedTo": "hr_manager"
  }
]
```

**OnboardingProgress.tasks** (array of task progress, mirrors template tasks with completion state):
```json
[
  {
    "title": "Complete tax forms",
    "description": "Fill out W-4 and state tax withholding forms",
    "category": "Paperwork",
    "requiredBy": "day_3",
    "assignedTo": "hr_manager",
    "completedAt": "2024-03-15T10:30:00.000Z",
    "completedById": "uuid-of-completer",
    "notes": "All forms submitted"
  }
]
```

**ActivityLog.changes** (JSON diff of field changes):
```json
{
  "field": "status",
  "oldValue": "ACTIVE",
  "newValue": "ON_LEAVE"
}
```

---

## 3. Full API Specification

### 3.1 Employees

#### POST /api/v1/employees
Create a new employee or volunteer profile.

**Request body:**
```json
{
  "firstName": "Jane",
  "lastName": "Doe",
  "email": "jane.doe@org.com",
  "phone": "+1234567890",
  "type": "FULL_TIME",
  "employeeId": "EMP-001",
  "departmentId": "uuid",
  "positionId": "uuid",
  "managerId": "uuid",
  "dateOfBirth": "1990-05-15",
  "gender": "FEMALE",
  "address": "123 Main St",
  "city": "San Francisco",
  "state": "CA",
  "country": "US",
  "emergencyContactName": "John Doe",
  "emergencyContactPhone": "+0987654321",
  "hireDate": "2024-01-15",
  "avatarUrl": "https://...",
  "bio": "Senior software engineer...",
  "salary": 95000,
  "salaryFrequency": "ANNUALLY",
  "tags": ["engineering", "team-lead"]
}
```

**Validation:**
- `firstName`: required, 1-100 chars
- `lastName`: required, 1-100 chars
- `email`: required, valid email, unique
- `employeeId`: required, unique
- `type`: required, one of EmployeeType enum
- `salary`: optional, positive number
- `hireDate`: optional, defaults to now

**Response:** `201` with created employee data.

**Side effects:**
- Creates ActivityLog entry (action: `EMPLOYEE_CREATED`)
- Auto-generates initial leave balances for the current year (based on all active LeaveTypes)

#### GET /api/v1/employees
List employees with filtering, search, and pagination.

**Query parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `page` | number | Page number (default: 1) |
| `pageSize` | number | Items per page (default: 20, max: 100) |
| `search` | string | Search firstName, lastName, email, employeeId |
| `departmentId` | uuid | Filter by department |
| `positionId` | uuid | Filter by position |
| `type` | EmployeeType | Filter by employee type |
| `status` | EmployeeStatus | Filter by status (default: excludes TERMINATED) |
| `managerId` | uuid | Filter by manager |
| `tags` | string | Comma-separated tags filter (any match) |
| `sortBy` | string | Sort field (default: `createdAt`) |
| `sortOrder` | `asc`/`desc` | Sort direction (default: `desc`) |

**Response:** `200` with paginated employee list (includes department/position names).

**Note:** By default, excludes soft-deleted employees (`deletedAt IS NULL`). Pass `includeTerminated=true` to include them.

#### GET /api/v1/employees/:id
Get full employee profile with related data.

**Response:** `200` with employee data including:
- Department name and code
- Position title and level
- Manager name
- Leave balance summary
- Recent attendance (last 5 entries)
- Active onboarding progress (if any)
- Skill count

#### PUT /api/v1/employees/:id
Update employee profile fields. Partial update supported (only send changed fields).

**Response:** `200` with updated employee.

**Side effects:**
- Creates ActivityLog entry (action: `EMPLOYEE_UPDATED`, changes: diff of old/new values)
- If `status` changed to `ON_LEAVE`, validates there is an approved leave request covering today

#### DELETE /api/v1/employees/:id
Soft-delete (terminate) an employee.

**Request body (optional):**
```json
{
  "terminationDate": "2024-06-30",
  "reason": "Contract ended"
}
```

**Side effects:**
- Sets `status = TERMINATED`, `deletedAt = now()`, `terminationDate` as provided or now
- Cancels all future shift assignments
- Cancels all pending leave requests
- Creates ActivityLog entry (action: `EMPLOYEE_TERMINATED`)

**Response:** `204` No Content.

#### GET /api/v1/employees/:id/attendance
Get attendance history for a specific employee.

**Query parameters:** `startDate`, `endDate`, `status`, `page`, `pageSize`

**Response:** `200` with paginated attendance records.

#### GET /api/v1/employees/:id/leaves
Get leave request history for a specific employee.

**Query parameters:** `status`, `year`, `page`, `pageSize`

**Response:** `200` with paginated leave requests (includes leave type name and color).

#### GET /api/v1/employees/:id/skills
Get all skills for an employee with proficiency and certification details.

**Response:** `200` with array of employee skills (includes skill name and category).

#### GET /api/v1/employees/:id/documents
Get all documents for an employee.

**Query parameters:** `type` (filter by DocumentType)

**Response:** `200` with array of documents.

#### GET /api/v1/employees/:id/direct-reports
Get all direct reports for a manager (org chart subtree).

**Query parameters:** `depth` (default: 1, max: 5 — how many levels deep to recurse)

**Response:** `200` with nested tree structure:
```json
{
  "data": {
    "id": "manager-uuid",
    "firstName": "Jane",
    "lastName": "Doe",
    "position": "Engineering Manager",
    "directReports": [
      {
        "id": "report-uuid",
        "firstName": "Bob",
        "lastName": "Smith",
        "position": "Senior Developer",
        "directReports": []
      }
    ]
  }
}
```

#### POST /api/v1/employees/import
Bulk import employees from CSV.

**Request:** `multipart/form-data` with CSV file.

**CSV columns:** firstName, lastName, email, phone, type, employeeId, departmentCode, positionTitle, hireDate

**Response:** `200` with import results:
```json
{
  "data": {
    "total": 50,
    "imported": 45,
    "skipped": 3,
    "errors": [
      { "row": 12, "email": "dup@org.com", "error": "Email already exists" },
      { "row": 27, "email": "", "error": "Email is required" }
    ]
  }
}
```

#### GET /api/v1/employees/export
Export employees to CSV.

**Query parameters:** Same filters as `GET /api/v1/employees` (department, status, type, etc.)

**Response:** `200` with `Content-Type: text/csv` and `Content-Disposition: attachment; filename=employees-export-{date}.csv`.

---

### 3.2 Departments

#### POST /api/v1/departments
Create a department.

**Request body:**
```json
{
  "name": "Engineering",
  "code": "ENG",
  "description": "Software engineering department",
  "parentId": "uuid-or-null",
  "headId": "uuid-or-null"
}
```

**Validation:**
- `name`: required, 1-100 chars
- `code`: required, 1-20 chars, unique, uppercase alphanumeric + hyphens
- `parentId`: optional, must reference existing department

**Response:** `201` with created department.

#### GET /api/v1/departments
List all departments (flat list with parent info).

**Query parameters:** `isActive`, `search`, `page`, `pageSize`

**Response:** `200` with paginated department list (includes employee count per department).

#### GET /api/v1/departments/:id
Get department detail with head employee info and employee count.

#### PUT /api/v1/departments/:id
Update department.

#### DELETE /api/v1/departments/:id
Deactivate department (set `isActive = false`). Fails if department has active employees — they must be reassigned first.

#### GET /api/v1/departments/tree
Get the full department hierarchy as a nested tree.

**Response:** `200`
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Engineering",
      "code": "ENG",
      "employeeCount": 25,
      "children": [
        {
          "id": "uuid",
          "name": "Frontend",
          "code": "ENG-FE",
          "employeeCount": 10,
          "children": []
        },
        {
          "id": "uuid",
          "name": "Backend",
          "code": "ENG-BE",
          "employeeCount": 15,
          "children": []
        }
      ]
    }
  ]
}
```

#### GET /api/v1/departments/:id/employees
List employees in a specific department.

**Query parameters:** `type`, `status`, `page`, `pageSize`

**Response:** `200` with paginated employee list.

---

### 3.3 Positions

#### POST /api/v1/positions
Create a position.

**Request body:**
```json
{
  "title": "Senior Software Engineer",
  "departmentId": "uuid",
  "description": "Lead technical design and implementation...",
  "level": 3,
  "minSalary": 80000,
  "maxSalary": 120000
}
```

**Validation:**
- `title`: required, 1-150 chars
- `departmentId`: required, must reference existing department
- `level`: required, integer 1-10
- `minSalary`/`maxSalary`: optional, positive, maxSalary >= minSalary

#### GET /api/v1/positions
List positions with optional filters.

**Query parameters:** `departmentId`, `isActive`, `search`, `page`, `pageSize`

#### GET /api/v1/positions/:id
Get position detail (includes department name and employee count).

#### PUT /api/v1/positions/:id
Update position.

#### DELETE /api/v1/positions/:id
Deactivate position (set `isActive = false`). Fails if position has active employees.

---

### 3.4 Shifts & Scheduling

#### POST /api/v1/shifts
Create a shift.

**Request body:**
```json
{
  "name": "Morning Shift",
  "date": "2024-03-15",
  "startTime": "2024-03-15T08:00:00.000Z",
  "endTime": "2024-03-15T16:00:00.000Z",
  "departmentId": "uuid",
  "capacity": 3,
  "notes": "Extra coverage needed for event"
}
```

**Validation:**
- `name`: required, 1-100 chars
- `date`: required, valid date, not in the past
- `startTime`/`endTime`: required, endTime > startTime
- `capacity`: optional, integer >= 1

**Side effects:** `createdById` is set from the authenticated user.

#### GET /api/v1/shifts
List shifts with filtering.

**Query parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `startDate` | date | Filter shifts from this date |
| `endDate` | date | Filter shifts up to this date |
| `departmentId` | uuid | Filter by department |
| `employeeId` | uuid | Filter by assigned employee |
| `status` | ShiftStatus | Filter by status |
| `page` | number | Page (default: 1) |
| `pageSize` | number | Per page (default: 20) |

#### PUT /api/v1/shifts/:id
Update a shift (cannot update if status is COMPLETED or CANCELLED).

#### DELETE /api/v1/shifts/:id
Cancel a shift (sets status to CANCELLED).

**Side effects:** All assignments for this shift are set to `DECLINED` and employees are notified (activity log).

#### POST /api/v1/shifts/:id/assign
Assign an employee to a shift.

**Request body:**
```json
{
  "employeeId": "uuid"
}
```

**Validation:**
- Employee must be ACTIVE
- Shift must not be CANCELLED or COMPLETED
- Shift must not be at capacity (`filledCount < capacity`)
- Employee must not already be assigned to this shift
- Employee must not have an overlapping shift on the same date/time

**Side effects:**
- Creates ShiftAssignment with status ASSIGNED
- Increments `filledCount` on the Shift
- Creates ActivityLog entry

**Response:** `201` with assignment data.

#### PUT /api/v1/shifts/assignments/:id
Update assignment status (confirm, decline, complete, no-show).

**Request body:**
```json
{
  "status": "CONFIRMED"
}
```

**Side effects:**
- If DECLINED: decrements `filledCount` on the Shift
- If CONFIRMED: sets `confirmedAt` timestamp
- Creates ActivityLog entry

#### GET /api/v1/shifts/calendar
Calendar view data for shift scheduling.

**Query parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `start` | date | Calendar range start (required) |
| `end` | date | Calendar range end (required) |
| `departmentId` | uuid | Filter by department |
| `view` | `week`/`month` | Calendar view type (default: month) |

**Response:** `200` with array of shift events formatted for calendar rendering:
```json
{
  "data": [
    {
      "id": "shift-uuid",
      "title": "Morning Shift",
      "start": "2024-03-15T08:00:00.000Z",
      "end": "2024-03-15T16:00:00.000Z",
      "status": "SCHEDULED",
      "department": "Engineering",
      "capacity": 3,
      "filledCount": 2,
      "assignments": [
        { "employeeId": "uuid", "employeeName": "Jane Doe", "status": "CONFIRMED" }
      ],
      "color": "#3b82f6"
    }
  ]
}
```

---

### 3.5 Attendance

#### POST /api/v1/attendance/check-in
Record employee check-in.

**Request body:**
```json
{
  "employeeId": "uuid",
  "notes": "Working from office"
}
```

**Validation:**
- Employee must be ACTIVE
- Employee must not already have a check-in for today

**Business logic:**
- Creates Attendance record with `checkIn = now()`, `date = today`
- Determines status: if checkIn is > 15 minutes after expected start (09:00 or shift start), status = `LATE`; otherwise `PRESENT`

**Response:** `201` with attendance record.

#### POST /api/v1/attendance/check-out
Record employee check-out.

**Request body:**
```json
{
  "employeeId": "uuid",
  "notes": "Completed day"
}
```

**Validation:**
- Employee must have a check-in record for today without a check-out

**Business logic:**
- Sets `checkOut = now()`
- Calculates `hoursWorked = (checkOut - checkIn)` in decimal hours
- Calculates `overtimeHours = max(0, hoursWorked - 8.0)`
- If `hoursWorked < 4`, updates status to `HALF_DAY`

**Response:** `200` with updated attendance record.

#### GET /api/v1/attendance
List attendance records with filtering.

**Query parameters:** `employeeId`, `departmentId`, `date`, `startDate`, `endDate`, `status`, `page`, `pageSize`

#### PUT /api/v1/attendance/:id
Correct/update an attendance record (admin/manager action).

**Request body:**
```json
{
  "checkIn": "2024-03-15T08:00:00.000Z",
  "checkOut": "2024-03-15T17:30:00.000Z",
  "status": "PRESENT",
  "notes": "Corrected: badge reader malfunction"
}
```

**Side effects:**
- Recalculates `hoursWorked` and `overtimeHours`
- Sets `approvedById` to the authenticated user
- Creates ActivityLog entry

#### GET /api/v1/attendance/summary
Monthly attendance summary per employee.

**Query parameters:** `month` (YYYY-MM, required), `departmentId`, `employeeId`

**Response:** `200`
```json
{
  "data": [
    {
      "employeeId": "uuid",
      "employeeName": "Jane Doe",
      "department": "Engineering",
      "totalDays": 22,
      "presentDays": 19,
      "absentDays": 1,
      "lateDays": 2,
      "halfDays": 0,
      "totalHours": 162.5,
      "overtimeHours": 8.0,
      "attendanceRate": 86.36
    }
  ]
}
```

#### GET /api/v1/attendance/today
Today's attendance overview for all employees.

**Query parameters:** `departmentId`

**Response:** `200`
```json
{
  "data": {
    "date": "2024-03-15",
    "totalEmployees": 50,
    "checkedIn": 42,
    "notCheckedIn": 8,
    "onLeave": 3,
    "late": 5,
    "employees": [
      {
        "id": "uuid",
        "name": "Jane Doe",
        "department": "Engineering",
        "checkIn": "2024-03-15T08:05:00.000Z",
        "checkOut": null,
        "status": "PRESENT"
      }
    ]
  }
}
```

---

### 3.6 Leave Management

#### POST /api/v1/leave-requests
Submit a leave request.

**Request body:**
```json
{
  "employeeId": "uuid",
  "leaveTypeId": "uuid",
  "startDate": "2024-04-01",
  "endDate": "2024-04-05",
  "reason": "Family vacation"
}
```

**Business logic:**
- Calculates `days` by counting weekdays between startDate and endDate (excludes Sat/Sun)
- Validates employee has sufficient leave balance (`totalDays - usedDays - pendingDays >= days`)
- Adds `days` to `pendingDays` on LeaveBalance
- Creates LeaveRequest with status PENDING

**Validation:**
- `startDate` must be today or future
- `endDate` >= `startDate`
- Leave type must be active
- No overlapping approved/pending leave requests for the same employee

**Response:** `201` with leave request.

#### GET /api/v1/leave-requests
List leave requests with filtering.

**Query parameters:** `employeeId`, `leaveTypeId`, `status`, `startDate`, `endDate`, `page`, `pageSize`, `sortBy`, `sortOrder`

**Note:** Managers see requests from their direct reports. Admins see all.

#### GET /api/v1/leave-requests/:id
Get leave request detail (includes employee name, leave type info, reviewer info).

#### PUT /api/v1/leave-requests/:id/approve
Approve a leave request.

**Request body (optional):**
```json
{
  "reviewNotes": "Approved. Enjoy your vacation!"
}
```

**Business logic:**
- Sets status = APPROVED, `reviewedById`, `reviewedAt`
- Moves `days` from `pendingDays` to `usedDays` on LeaveBalance
- Creates ActivityLog entry

**Validation:**
- Request must be in PENDING status
- Reviewer must not be the same employee (cannot approve own leave)

#### PUT /api/v1/leave-requests/:id/reject
Reject a leave request.

**Request body:**
```json
{
  "reviewNotes": "Insufficient coverage during that period"
}
```

**Business logic:**
- Sets status = REJECTED, `reviewedById`, `reviewedAt`
- Subtracts `days` from `pendingDays` on LeaveBalance (restores balance)
- Creates ActivityLog entry

#### PUT /api/v1/leave-requests/:id/cancel
Cancel a leave request (by the employee).

**Business logic:**
- If PENDING: subtracts `days` from `pendingDays`
- If APPROVED: subtracts `days` from `usedDays` (restores balance)
- Sets status = CANCELLED
- Creates ActivityLog entry

**Validation:**
- Only the requesting employee or an admin can cancel
- Cannot cancel if start date has already passed and status is APPROVED (past leave cannot be cancelled)

#### GET /api/v1/leave-balances
Get leave balances for an employee.

**Query parameters:** `employeeId` (required), `year` (default: current year)

**Response:** `200`
```json
{
  "data": [
    {
      "id": "uuid",
      "leaveType": { "name": "Annual Leave", "code": "AL", "color": "#3b82f6" },
      "year": 2024,
      "totalDays": 20,
      "usedDays": 5,
      "pendingDays": 3,
      "carryForward": 2,
      "remainingDays": 12
    }
  ]
}
```

**Note:** `remainingDays` = `totalDays + carryForward - usedDays - pendingDays` (computed, not stored).

#### CRUD /api/v1/leave-types
Standard CRUD for leave type configuration.

**POST /api/v1/leave-types** body:
```json
{
  "name": "Annual Leave",
  "code": "AL",
  "description": "Paid annual leave",
  "defaultDays": 20,
  "isPaid": true,
  "color": "#3b82f6"
}
```

---

### 3.7 Onboarding

#### POST /api/v1/onboarding/templates
Create an onboarding template.

**Request body:**
```json
{
  "name": "Engineering Onboarding",
  "description": "Standard onboarding for engineering roles",
  "positionId": "uuid",
  "departmentId": "uuid",
  "tasks": [
    {
      "title": "Set up development environment",
      "description": "Install IDE, clone repos, configure local DB",
      "category": "Technical Setup",
      "requiredBy": "day_1",
      "assignedTo": "buddy"
    },
    {
      "title": "Complete HR paperwork",
      "description": "Tax forms, NDA, benefits enrollment",
      "category": "Paperwork",
      "requiredBy": "day_3",
      "assignedTo": "hr_manager"
    }
  ]
}
```

#### GET /api/v1/onboarding/templates
List onboarding templates. Query: `departmentId`, `positionId`, `isActive`, `page`, `pageSize`.

#### GET /api/v1/onboarding/templates/:id
Get template detail.

#### PUT /api/v1/onboarding/templates/:id
Update template.

#### DELETE /api/v1/onboarding/templates/:id
Deactivate template (`isActive = false`).

#### POST /api/v1/onboarding/assign
Assign an onboarding template to an employee.

**Request body:**
```json
{
  "employeeId": "uuid",
  "templateId": "uuid"
}
```

**Business logic:**
- Copies task definitions from template into progress record
- Adds `completedAt: null`, `completedById: null`, `notes: null` to each task
- Sets status = IN_PROGRESS, startedAt = now()

#### GET /api/v1/onboarding/:employeeId
Get onboarding progress for an employee.

**Response:** `200` with progress data including completion percentage:
```json
{
  "data": {
    "id": "uuid",
    "templateName": "Engineering Onboarding",
    "status": "IN_PROGRESS",
    "startedAt": "2024-03-01T...",
    "completedAt": null,
    "completionPercentage": 40,
    "totalTasks": 10,
    "completedTasks": 4,
    "tasks": [...]
  }
}
```

#### PUT /api/v1/onboarding/:id/task/:taskIndex
Complete (or uncomplete) a specific onboarding task.

**Request body:**
```json
{
  "completed": true,
  "notes": "All forms submitted and verified"
}
```

**Business logic:**
- Updates the task at `taskIndex` in the JSON array
- If `completed = true`: sets `completedAt`, `completedById`
- If `completed = false`: clears `completedAt`, `completedById`, `notes`
- Recalculates completion percentage
- If all tasks complete: sets progress status = COMPLETED, completedAt = now()
- Creates ActivityLog entry

---

### 3.8 Skills

#### POST /api/v1/skills
Create a skill in the catalog.

**Request body:**
```json
{
  "name": "TypeScript",
  "category": "Programming Languages",
  "description": "TypeScript programming language proficiency"
}
```

#### GET /api/v1/skills
List skills. Query: `category`, `search`, `page`, `pageSize`.

#### GET /api/v1/skills/:id
Get skill detail (includes count of employees with this skill per proficiency level).

#### PUT /api/v1/skills/:id
Update skill.

#### DELETE /api/v1/skills/:id
Delete skill (fails if any employees have this skill assigned).

#### POST /api/v1/employees/:id/skills
Add a skill to an employee.

**Request body:**
```json
{
  "skillId": "uuid",
  "proficiency": "ADVANCED",
  "certifiedDate": "2024-01-15",
  "expiryDate": "2025-01-15",
  "certificateUrl": "https://..."
}
```

#### PUT /api/v1/employee-skills/:id
Update employee skill proficiency or certification details.

#### DELETE /api/v1/employee-skills/:id
Remove a skill from an employee.

---

### 3.9 Documents

#### POST /api/v1/employees/:id/documents
Upload a document for an employee.

**Request:** `multipart/form-data` with file and metadata.

**Form fields:**
- `file`: the document file (max 10MB)
- `name`: document display name
- `type`: one of DocumentType enum

**Business logic:**
- Stores file (local disk in dev, S3-compatible in prod)
- Creates Document record with `fileUrl` pointing to stored location
- Sets `uploadedById` from authenticated user

**Response:** `201` with document record.

#### DELETE /api/v1/documents/:id
Delete a document (removes both record and file).

---

### 3.10 Reports

#### GET /api/v1/reports/headcount
Headcount breakdown by department, type, and status.

**Query parameters:** `departmentId`, `asOfDate` (default: today)

**Response:** `200`
```json
{
  "data": {
    "total": 150,
    "byDepartment": [
      { "departmentId": "uuid", "department": "Engineering", "count": 45 }
    ],
    "byType": [
      { "type": "FULL_TIME", "count": 100 },
      { "type": "VOLUNTEER", "count": 30 }
    ],
    "byStatus": [
      { "status": "ACTIVE", "count": 140 },
      { "status": "ON_LEAVE", "count": 10 }
    ]
  }
}
```

#### GET /api/v1/reports/attendance-rate
Attendance rate statistics over a period.

**Query parameters:** `startDate`, `endDate`, `departmentId`, `groupBy` (`day`/`week`/`month`)

**Response:** `200`
```json
{
  "data": {
    "overallRate": 92.5,
    "periods": [
      { "period": "2024-03", "rate": 93.2, "totalDays": 22, "presentDays": 20.5 }
    ],
    "byDepartment": [
      { "department": "Engineering", "rate": 95.1 }
    ]
  }
}
```

#### GET /api/v1/reports/leave-summary
Leave usage summary across the organization.

**Query parameters:** `year` (default: current), `departmentId`, `leaveTypeId`

**Response:** `200`
```json
{
  "data": {
    "byType": [
      {
        "leaveType": "Annual Leave",
        "totalAllocated": 3000,
        "totalUsed": 1200,
        "totalPending": 150,
        "utilizationRate": 40.0
      }
    ],
    "byDepartment": [
      { "department": "Engineering", "totalUsed": 300, "avgPerEmployee": 6.7 }
    ],
    "topUsers": [
      { "employeeName": "Jane Doe", "totalDays": 18 }
    ]
  }
}
```

#### GET /api/v1/reports/turnover
Employee turnover rate calculation.

**Query parameters:** `startDate`, `endDate`, `departmentId`

**Response:** `200`
```json
{
  "data": {
    "period": { "start": "2024-01-01", "end": "2024-06-30" },
    "totalAtStart": 140,
    "totalAtEnd": 150,
    "newHires": 20,
    "terminations": 10,
    "turnoverRate": 6.9,
    "byDepartment": [
      { "department": "Engineering", "turnoverRate": 4.2 }
    ],
    "byMonth": [
      { "month": "2024-01", "hires": 3, "terminations": 1 }
    ]
  }
}
```

#### GET /api/v1/reports/skills-matrix
Skills distribution across the organization.

**Query parameters:** `departmentId`, `category`

**Response:** `200`
```json
{
  "data": {
    "skills": [
      {
        "skillName": "TypeScript",
        "category": "Programming Languages",
        "totalEmployees": 25,
        "byProficiency": {
          "BEGINNER": 5,
          "INTERMEDIATE": 10,
          "ADVANCED": 8,
          "EXPERT": 2
        }
      }
    ],
    "expiringCertifications": [
      {
        "employeeName": "Jane Doe",
        "skillName": "AWS Certified",
        "expiryDate": "2024-04-15",
        "daysUntilExpiry": 12
      }
    ]
  }
}
```

---

### 3.11 Dashboard

#### GET /api/v1/dashboard
HR overview dashboard data (single aggregated endpoint).

**Response:** `200`
```json
{
  "data": {
    "headcount": {
      "total": 150,
      "active": 140,
      "onLeave": 10,
      "byType": { "FULL_TIME": 100, "PART_TIME": 20, "VOLUNTEER": 30 }
    },
    "attendanceToday": {
      "checkedIn": 120,
      "notCheckedIn": 20,
      "late": 5,
      "onLeave": 10,
      "rate": 85.7
    },
    "pendingLeaveRequests": 8,
    "upcomingShifts": [
      { "id": "uuid", "name": "Morning Shift", "date": "2024-03-16", "filledCount": 2, "capacity": 3 }
    ],
    "newHires": [
      { "id": "uuid", "name": "Bob Smith", "position": "Developer", "hireDate": "2024-03-10" }
    ],
    "upcomingAnniversaries": [
      { "id": "uuid", "name": "Jane Doe", "years": 3, "date": "2024-03-20" }
    ],
    "expiringCertifications": [
      { "employeeName": "Alice Johnson", "skill": "First Aid", "expiryDate": "2024-04-01" }
    ],
    "recentActivity": [
      { "id": "uuid", "action": "LEAVE_APPROVED", "description": "Annual leave approved for Jane Doe", "createdAt": "..." }
    ]
  }
}
```

---

### 3.12 System

#### GET /health
Health check endpoint (public, no auth).

**Response:** `200`
```json
{
  "status": "ok",
  "version": "1.0.0",
  "uptime": 12345,
  "database": "connected"
}
```

#### GET /api/v1/info
Module info and A2A agent card (public, no auth).

**Response:** `200`
```json
{
  "name": "forge-hr",
  "version": "1.0.0",
  "description": "HR & Volunteer Management — employee profiles, attendance, leave management, shift scheduling, onboarding, and workforce reporting",
  "url": "http://localhost:4004",
  "skills": [
    {
      "id": "hr.employee.create",
      "name": "Create Employee",
      "description": "Creates a new employee or volunteer profile",
      "inputSchema": {},
      "outputSchema": {}
    },
    {
      "id": "hr.attendance.checkin",
      "name": "Check In Employee",
      "description": "Records employee attendance check-in",
      "inputSchema": {},
      "outputSchema": {}
    },
    {
      "id": "hr.leave.submit",
      "name": "Submit Leave Request",
      "description": "Submits a new leave request for approval",
      "inputSchema": {},
      "outputSchema": {}
    },
    {
      "id": "hr.shift.create",
      "name": "Create Shift",
      "description": "Creates a new shift for scheduling",
      "inputSchema": {},
      "outputSchema": {}
    },
    {
      "id": "hr.report.headcount",
      "name": "Get Headcount Report",
      "description": "Returns headcount breakdown by department, type, and status",
      "inputSchema": {},
      "outputSchema": {}
    },
    {
      "id": "hr.dashboard.overview",
      "name": "Get HR Dashboard",
      "description": "Returns aggregated HR overview data",
      "inputSchema": {},
      "outputSchema": {}
    }
  ],
  "authentication": {
    "type": "bearer",
    "required": true
  }
}
```

---

## 4. Project Structure

```
forge-hr/
├── prisma/
│   ├── schema.prisma
│   ├── seed.ts                       # Seed data for development
│   └── migrations/
├── src/
│   ├── index.ts                      # App entry point, server startup
│   ├── app.ts                        # Express app setup, middleware registration
│   ├── config/
│   │   ├── index.ts                  # Environment config loader
│   │   └── constants.ts              # Business rule constants (LATE_THRESHOLD_MINUTES, etc.)
│   ├── middleware/
│   │   ├── auth.ts                   # JWT verification middleware
│   │   ├── validate.ts               # Zod validation middleware
│   │   ├── error-handler.ts          # Global error handler
│   │   ├── request-id.ts             # X-Request-Id middleware
│   │   └── logger.ts                 # Request/response logging middleware
│   ├── errors/
│   │   └── index.ts                  # AppError, NotFoundError, ValidationError, etc.
│   ├── validators/
│   │   ├── employee.validator.ts
│   │   ├── department.validator.ts
│   │   ├── position.validator.ts
│   │   ├── shift.validator.ts
│   │   ├── attendance.validator.ts
│   │   ├── leave.validator.ts
│   │   ├── onboarding.validator.ts
│   │   ├── skill.validator.ts
│   │   ├── document.validator.ts
│   │   └── common.validator.ts       # Shared schemas (pagination, date range, uuid)
│   ├── services/
│   │   ├── employee.service.ts
│   │   ├── department.service.ts
│   │   ├── position.service.ts
│   │   ├── shift.service.ts
│   │   ├── attendance.service.ts
│   │   ├── leave.service.ts
│   │   ├── onboarding.service.ts
│   │   ├── skill.service.ts
│   │   ├── document.service.ts
│   │   ├── report.service.ts
│   │   ├── dashboard.service.ts
│   │   └── activity-log.service.ts
│   ├── routes/
│   │   ├── index.ts                  # Route aggregator
│   │   ├── employee.routes.ts
│   │   ├── department.routes.ts
│   │   ├── position.routes.ts
│   │   ├── shift.routes.ts
│   │   ├── attendance.routes.ts
│   │   ├── leave.routes.ts
│   │   ├── onboarding.routes.ts
│   │   ├── skill.routes.ts
│   │   ├── document.routes.ts
│   │   ├── report.routes.ts
│   │   ├── dashboard.routes.ts
│   │   └── system.routes.ts
│   ├── utils/
│   │   ├── date.ts                   # Date helpers (weekday counting, etc.)
│   │   ├── csv.ts                    # CSV import/export helpers
│   │   ├── pagination.ts             # Pagination helper (offset, meta calc)
│   │   └── file-upload.ts            # Multer config for document uploads
│   └── types/
│       └── index.ts                  # Shared TypeScript interfaces/types
├── client/
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── package.json
│   └── src/
│       ├── main.tsx                  # React entry, providers setup
│       ├── App.tsx                   # Router + layout
│       ├── api/
│       │   ├── client.ts             # Axios instance with auth interceptors
│       │   ├── employees.ts          # Employee API functions
│       │   ├── departments.ts
│       │   ├── positions.ts
│       │   ├── shifts.ts
│       │   ├── attendance.ts
│       │   ├── leaves.ts
│       │   ├── onboarding.ts
│       │   ├── skills.ts
│       │   ├── documents.ts
│       │   ├── reports.ts
│       │   └── dashboard.ts
│       ├── hooks/
│       │   ├── useEmployees.ts       # TanStack Query hooks for employees
│       │   ├── useDepartments.ts
│       │   ├── usePositions.ts
│       │   ├── useShifts.ts
│       │   ├── useAttendance.ts
│       │   ├── useLeaves.ts
│       │   ├── useOnboarding.ts
│       │   ├── useSkills.ts
│       │   ├── useDocuments.ts
│       │   ├── useReports.ts
│       │   └── useDashboard.ts
│       ├── components/
│       │   ├── layout/
│       │   │   ├── AppLayout.tsx      # Sidebar + header + content area
│       │   │   ├── Sidebar.tsx
│       │   │   └── Header.tsx
│       │   ├── common/
│       │   │   ├── DataTable.tsx      # Generic sortable/filterable data table
│       │   │   ├── PageHeader.tsx
│       │   │   ├── StatCard.tsx
│       │   │   ├── StatusChip.tsx
│       │   │   ├── ConfirmDialog.tsx
│       │   │   ├── EmptyState.tsx
│       │   │   ├── LoadingSpinner.tsx
│       │   │   └── SearchInput.tsx
│       │   ├── employees/
│       │   │   ├── EmployeeTable.tsx
│       │   │   ├── EmployeeForm.tsx
│       │   │   ├── EmployeeProfile.tsx
│       │   │   ├── EmployeeCard.tsx
│       │   │   └── OrgChart.tsx
│       │   ├── departments/
│       │   │   ├── DepartmentTree.tsx
│       │   │   ├── DepartmentForm.tsx
│       │   │   └── DepartmentCard.tsx
│       │   ├── shifts/
│       │   │   ├── ShiftCalendar.tsx
│       │   │   ├── ShiftForm.tsx
│       │   │   ├── ShiftCard.tsx
│       │   │   └── AssignmentDialog.tsx
│       │   ├── attendance/
│       │   │   ├── AttendanceTracker.tsx
│       │   │   ├── CheckInOutButton.tsx
│       │   │   ├── AttendanceSummary.tsx
│       │   │   └── AttendanceChart.tsx
│       │   ├── leaves/
│       │   │   ├── LeaveRequestForm.tsx
│       │   │   ├── LeaveApprovalQueue.tsx
│       │   │   ├── LeaveBalanceCard.tsx
│       │   │   ├── LeaveCalendar.tsx
│       │   │   └── LeaveHistoryTable.tsx
│       │   ├── onboarding/
│       │   │   ├── OnboardingTemplateForm.tsx
│       │   │   ├── OnboardingProgress.tsx
│       │   │   ├── TaskChecklist.tsx
│       │   │   └── OnboardingAssignDialog.tsx
│       │   ├── skills/
│       │   │   ├── SkillsMatrix.tsx
│       │   │   ├── SkillForm.tsx
│       │   │   └── EmployeeSkillCard.tsx
│       │   ├── reports/
│       │   │   ├── HeadcountChart.tsx
│       │   │   ├── AttendanceRateChart.tsx
│       │   │   ├── LeaveSummaryChart.tsx
│       │   │   ├── TurnoverChart.tsx
│       │   │   └── SkillsDistribution.tsx
│       │   └── dashboard/
│       │       ├── DashboardStats.tsx
│       │       ├── AttendanceDonut.tsx
│       │       ├── RecentActivity.tsx
│       │       ├── UpcomingShifts.tsx
│       │       └── PendingLeaves.tsx
│       ├── pages/
│       │   ├── DashboardPage.tsx
│       │   ├── EmployeesPage.tsx
│       │   ├── EmployeeDetailPage.tsx
│       │   ├── EmployeeCreatePage.tsx
│       │   ├── DepartmentsPage.tsx
│       │   ├── PositionsPage.tsx
│       │   ├── ShiftsPage.tsx
│       │   ├── AttendancePage.tsx
│       │   ├── LeavesPage.tsx
│       │   ├── LeaveTypesPage.tsx
│       │   ├── OnboardingPage.tsx
│       │   ├── SkillsPage.tsx
│       │   ├── ReportsPage.tsx
│       │   └── SettingsPage.tsx
│       ├── theme/
│       │   └── index.ts              # MUI theme configuration
│       ├── types/
│       │   └── index.ts              # Frontend TypeScript types
│       └── utils/
│           ├── format.ts             # Date/number formatting
│           └── constants.ts          # Frontend constants (status colors, etc.)
├── tests/
│   ├── setup.ts                      # Test setup (mock Prisma, env)
│   ├── helpers.ts                    # Test helper functions
│   ├── unit/
│   │   ├── employee.service.test.ts
│   │   ├── attendance.service.test.ts
│   │   ├── leave.service.test.ts
│   │   ├── shift.service.test.ts
│   │   └── report.service.test.ts
│   └── integration/
│       ├── employee.routes.test.ts
│       ├── attendance.routes.test.ts
│       ├── leave.routes.test.ts
│       ├── shift.routes.test.ts
│       └── dashboard.routes.test.ts
├── .github/
│   └── workflows/
│       └── ci.yml
├── Dockerfile
├── docker-compose.yml
├── package.json
├── tsconfig.json
├── .env.example
├── .gitignore
├── .eslintrc.json
├── .prettierrc
└── README.md
```

---

## 5. Seed Data

The seed script (`prisma/seed.ts`) creates:

1. **Departments (6):**
   - Executive (EXEC) — no parent
   - Engineering (ENG) — parent: Executive
   - Frontend Team (ENG-FE) — parent: Engineering
   - Backend Team (ENG-BE) — parent: Engineering
   - Human Resources (HR) — parent: Executive
   - Marketing (MKT) — parent: Executive

2. **Positions (8):**
   - CEO (Executive, level 10)
   - VP of Engineering (Engineering, level 8)
   - Frontend Developer (Frontend Team, level 3)
   - Senior Frontend Developer (Frontend Team, level 5)
   - Backend Developer (Backend Team, level 3)
   - Senior Backend Developer (Backend Team, level 5)
   - HR Manager (HR, level 6)
   - Marketing Specialist (Marketing, level 3)

3. **Employees (15):**
   - 10 full-time, 2 part-time, 3 volunteers
   - CEO manages VP Eng, HR Manager, Marketing Specialist
   - VP Eng manages senior devs
   - Senior devs manage junior devs
   - Mix of departments and positions

4. **Leave Types (5):**
   - Annual Leave (AL, 20 days, paid, #3b82f6)
   - Sick Leave (SL, 10 days, paid, #ef4444)
   - Personal Leave (PL, 5 days, paid, #f59e0b)
   - Unpaid Leave (UL, 30 days, unpaid, #6b7280)
   - Volunteer Time Off (VTO, 5 days, paid, #10b981)

5. **Leave Balances:** Auto-generated for all employees for current year

6. **Skills (10):**
   - TypeScript, React, Node.js, Python, PostgreSQL
   - Project Management, First Aid, Public Speaking, Data Analysis, Design

7. **Employee Skills (20):** Various employees with different proficiency levels

8. **Shifts (10):** A week of shifts across departments

9. **Attendance Records (30):** Past 2 weeks of attendance data

10. **Leave Requests (5):** Mix of pending, approved, rejected

11. **Onboarding Templates (2):** Engineering onboarding (8 tasks), General onboarding (5 tasks)

12. **Onboarding Progress (2):** Two new hires with partial progress

13. **Activity Log (10):** Sample entries for recent actions

---

## 6. Business Logic Details

### 6.1 Leave Day Calculation
```typescript
function calculateWeekdays(startDate: Date, endDate: Date): number {
  let count = 0;
  const current = new Date(startDate);
  while (current <= endDate) {
    const dayOfWeek = current.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) { // Skip Sun (0) and Sat (6)
      count++;
    }
    current.setDate(current.getDate() + 1);
  }
  return count;
}
```

### 6.2 Attendance Hours Calculation
```typescript
function calculateHoursWorked(checkIn: Date, checkOut: Date): { hoursWorked: number; overtimeHours: number } {
  const diffMs = checkOut.getTime() - checkIn.getTime();
  const hoursWorked = Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100; // 2 decimal places
  const overtimeHours = Math.max(0, hoursWorked - 8);
  return { hoursWorked, overtimeHours };
}
```

### 6.3 Late Detection
```typescript
const LATE_THRESHOLD_MINUTES = 15;
const DEFAULT_START_TIME = '09:00';

function determineAttendanceStatus(checkInTime: Date, shiftStartTime?: Date): AttendanceStatus {
  const expectedStart = shiftStartTime || parseTime(DEFAULT_START_TIME, checkInTime);
  const diffMinutes = (checkInTime.getTime() - expectedStart.getTime()) / (1000 * 60);
  return diffMinutes > LATE_THRESHOLD_MINUTES ? 'LATE' : 'PRESENT';
}
```

### 6.4 Leave Balance Flow

```
[Employee submits leave request]
  → pendingDays += days
  → status = PENDING

[Manager approves]
  → pendingDays -= days
  → usedDays += days
  → status = APPROVED

[Manager rejects]
  → pendingDays -= days
  → status = REJECTED

[Employee cancels (while PENDING)]
  → pendingDays -= days
  → status = CANCELLED

[Employee cancels (while APPROVED, future dates)]
  → usedDays -= days
  → status = CANCELLED
```

### 6.5 Org Chart Recursive Query
```typescript
async function getOrgTree(employeeId: string, depth: number = 1): Promise<OrgNode> {
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: {
      position: true,
      directReports: depth > 0 ? {
        where: { deletedAt: null },
        include: { position: true }
      } : false
    }
  });

  return {
    id: employee.id,
    firstName: employee.firstName,
    lastName: employee.lastName,
    position: employee.position?.title,
    directReports: depth > 0
      ? await Promise.all(employee.directReports.map(r => getOrgTree(r.id, depth - 1)))
      : []
  };
}
```

### 6.6 Annual Carry-Forward
```typescript
async function rolloverLeaveBalances(year: number): Promise<void> {
  const MAX_CARRY_FORWARD = 5; // configurable
  const previousYear = year - 1;

  const balances = await prisma.leaveBalance.findMany({
    where: { year: previousYear },
    include: { leaveType: true }
  });

  for (const balance of balances) {
    const remaining = Number(balance.totalDays) - Number(balance.usedDays);
    const carryForward = Math.min(Math.max(remaining, 0), MAX_CARRY_FORWARD);

    await prisma.leaveBalance.upsert({
      where: {
        employeeId_leaveTypeId_year: {
          employeeId: balance.employeeId,
          leaveTypeId: balance.leaveTypeId,
          year: year
        }
      },
      create: {
        employeeId: balance.employeeId,
        leaveTypeId: balance.leaveTypeId,
        year: year,
        totalDays: balance.leaveType.defaultDays,
        carryForward: carryForward
      },
      update: {
        carryForward: carryForward
      }
    });
  }
}
```

---

## 7. Frontend Pages Specification

### 7.1 Dashboard Page (`/`)
- **Top row:** 4 stat cards (Total Employees, Checked In Today, Pending Leave Requests, Upcoming Shifts)
- **Middle row:** Attendance donut chart (Present/Absent/Late/On Leave) + Leave calendar (MUI DateCalendar highlighting leave days)
- **Bottom row:** Recent Activity timeline + New Hires list + Expiring Certifications alerts

### 7.2 Employee Directory (`/employees`)
- DataTable with columns: Name (avatar + name), Employee ID, Department, Position, Type, Status, Hire Date
- Search bar (name, email, ID)
- Filter chips: Department dropdown, Type dropdown, Status dropdown
- Bulk actions: Export CSV
- "Add Employee" button opens `/employees/new`

### 7.3 Employee Profile (`/employees/:id`)
- Header: Avatar, name, title, department, status badge, contact info
- Tabs:
  - **Overview:** Personal info, employment details, manager, emergency contact
  - **Attendance:** Monthly calendar view with attendance dots, summary stats
  - **Leaves:** Balance cards per leave type, request history table
  - **Skills:** Skill chips with proficiency badges, add/edit dialog
  - **Documents:** Document list with type icons, upload button
  - **Onboarding:** Checklist progress (if active)
  - **Direct Reports:** Mini org chart (if manager)

### 7.4 Department Org Chart (`/departments`)
- Tree visualization using MUI TreeView or a custom nested layout
- Each node shows: department name, code, head, employee count
- Click node to expand and see child departments
- Side panel: department details form

### 7.5 Shift Calendar (`/shifts`)
- FullCalendar or MUI-based week/month calendar view
- Shifts shown as colored blocks (color by department)
- Click shift to view details and manage assignments
- "Create Shift" dialog
- Filter by department

### 7.6 Attendance Tracker (`/attendance`)
- Today's view: Table of all employees with check-in/check-out status
- Quick check-in/check-out buttons per employee
- Monthly view: Calendar grid with attendance status dots per employee
- Summary stats at top: Present, Absent, Late, On Leave

### 7.7 Leave Management (`/leaves`)
- Two tabs:
  - **My Requests:** Employee's own leave history + "New Request" form
  - **Approval Queue:** Pending requests from direct reports with Approve/Reject actions
- Leave balance cards across the top
- Calendar view highlighting leave periods (color-coded by type)

### 7.8 Onboarding (`/onboarding`)
- Template management: List of templates with create/edit
- Active onboarding: List of employees currently being onboarded
- Progress view: Checklist with checkboxes, completion percentage bar, notes per task

### 7.9 Skills Matrix (`/skills`)
- Heat map grid: Skills on Y-axis, Departments on X-axis, cell color = proficiency count
- Skill catalog management (add/edit skills)
- Expiring certifications alert banner
- Click cell to see which employees have that skill in that department

### 7.10 Reports (`/reports`)
- Tab-based report selector: Headcount, Attendance Rate, Leave Summary, Turnover, Skills
- Each tab: Date range picker, department filter, chart + data table
- Export to CSV button
- Charts: Recharts bar/line/pie charts

### 7.11 Settings (`/settings`)
- Leave type configuration (CRUD table)
- Business rules: Late threshold, overtime threshold, max carry-forward
- Onboarding template management link

---

## 8. Implementation Order

Build the module in this sequence to resolve dependencies and enable incremental testing:

### Phase 1: Foundation (Day 1)
1. Project scaffolding (package.json, tsconfig, eslint, prettier)
2. Prisma schema + initial migration
3. Express app setup with middleware stack (auth, validation, error handling, logging, request-id)
4. Error classes
5. Config and constants
6. Health check + info endpoints
7. Pagination and date utility helpers

### Phase 2: Core CRUD (Day 2)
8. Department service + routes + validators
9. Position service + routes + validators
10. Employee service + routes + validators (full CRUD + search/filter)
11. Activity log service
12. Seed script

### Phase 3: Scheduling & Attendance (Day 3)
13. Shift service + routes + validators
14. Shift assignment logic
15. Shift calendar endpoint
16. Attendance service (check-in/check-out, hours calculation, late detection)
17. Attendance summary + today endpoints

### Phase 4: Leave Management (Day 4)
18. Leave type CRUD
19. Leave balance management
20. Leave request service (submit, approve, reject, cancel with balance flow)
21. Leave balance auto-creation on employee create

### Phase 5: Onboarding, Skills, Documents (Day 5)
22. Onboarding template CRUD
23. Onboarding assignment + task completion
24. Skill catalog CRUD
25. Employee skill management
26. Document upload/delete with Multer

### Phase 6: Reports & Dashboard (Day 6)
27. Report service (headcount, attendance rate, leave summary, turnover, skills matrix)
28. Dashboard aggregation service
29. CSV import/export for employees

### Phase 7: Frontend (Days 7-10)
30. Vite + React + MUI + Router setup
31. API client layer + TanStack Query hooks
32. Layout (sidebar, header)
33. Dashboard page with charts
34. Employee directory + profile pages
35. Department tree + position pages
36. Shift calendar page
37. Attendance tracker page
38. Leave management page
39. Onboarding page
40. Skills matrix page
41. Reports page
42. Settings page

### Phase 8: Testing & Polish (Day 11)
43. Unit tests for services (employee, attendance, leave, shift, report)
44. Integration tests for key routes
45. Docker setup (Dockerfile + docker-compose.yml)
46. CI/CD workflow
47. Final README and documentation

---

## 9. Docker Configuration

### Dockerfile
Multi-stage build following CONVENTIONS.md pattern:
- Stage 1 (api-builder): Install deps, generate Prisma client, compile TypeScript
- Stage 2 (client-builder): Build React app with Vite
- Stage 3 (runner): Minimal production image, non-root user, health check
- Port: 4004

### docker-compose.yml
- `app` service: builds from Dockerfile, port 4004, depends on db
- `db` service: postgres:16-alpine, database `forge_hr`, health check
- Volume: `pgdata` for persistent database storage

---

## 10. Environment Variables

```env
# Server
PORT=4004
NODE_ENV=development

# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/forge_hr

# Auth
JWT_SECRET=your-jwt-secret-here

# CORS
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:4004

# Logging
LOG_LEVEL=info

# File Upload
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=10485760

# Business Rules
LATE_THRESHOLD_MINUTES=15
OVERTIME_THRESHOLD_HOURS=8
MAX_CARRY_FORWARD_DAYS=5
DEFAULT_WORK_START_TIME=09:00
```
