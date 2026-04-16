// ============================================================
// FORGE HR - Frontend Type Definitions
// Matches backend Prisma models and API response shapes
// ============================================================

// --- Enums ---

export type EmployeeType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN' | 'VOLUNTEER';
export type EmployeeStatus = 'ACTIVE' | 'ON_LEAVE' | 'TERMINATED' | 'SUSPENDED';
export type Gender = 'MALE' | 'FEMALE' | 'NON_BINARY' | 'PREFER_NOT_TO_SAY';
export type SalaryFrequency = 'HOURLY' | 'MONTHLY' | 'ANNUALLY';
export type ShiftStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type ShiftAssignmentStatus = 'ASSIGNED' | 'CONFIRMED' | 'DECLINED' | 'NO_SHOW' | 'COMPLETED';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'HOLIDAY' | 'WEEKEND';
export type LeaveRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type OnboardingStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
export type SkillProficiency = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
export type DocumentType = 'RESUME' | 'ID_PROOF' | 'CONTRACT' | 'CERTIFICATE' | 'OTHER';

// --- API Response Wrappers ---

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PaginationParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// --- Domain Models ---

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string | null;
  parentId: string | null;
  parent?: Department;
  children?: Department[];
  managerId: string | null;
  manager?: Employee;
  employees?: Employee[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Position {
  id: string;
  title: string;
  code: string;
  description: string | null;
  departmentId: string;
  department?: Department;
  minSalary: number | null;
  maxSalary: number | null;
  isActive: boolean;
  employees?: Employee[];
  createdAt: string;
  updatedAt: string;
}

export interface Employee {
  id: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  dateOfBirth: string | null;
  gender: Gender | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
  country: string | null;
  avatarUrl: string | null;

  // Employment details
  type: EmployeeType;
  status: EmployeeStatus;
  departmentId: string;
  department?: Department;
  positionId: string;
  position?: Position;
  managerId: string | null;
  manager?: Employee;
  directReports?: Employee[];
  hireDate: string;
  terminationDate: string | null;

  // Compensation
  salary: number;
  salaryFrequency: SalaryFrequency;

  // Emergency contact
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;

  // Relations
  attendance?: Attendance[];
  leaveRequests?: LeaveRequest[];
  leaveBalances?: LeaveBalance[];
  skills?: EmployeeSkill[];
  documents?: Document[];
  shiftAssignments?: ShiftAssignment[];
  onboardingProgress?: OnboardingProgress[];
  activityLogs?: ActivityLog[];

  createdAt: string;
  updatedAt: string;
}

export interface Shift {
  id: string;
  name: string;
  description: string | null;
  date: string;
  startTime: string;
  endTime: string;
  breakDurationMinutes: number;
  status: ShiftStatus;
  departmentId: string | null;
  department?: Department;
  maxCapacity: number;
  assignments?: ShiftAssignment[];
  createdAt: string;
  updatedAt: string;
}

export interface ShiftAssignment {
  id: string;
  shiftId: string;
  shift?: Shift;
  employeeId: string;
  employee?: Employee;
  status: ShiftAssignmentStatus;
  checkInTime: string | null;
  checkOutTime: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Attendance {
  id: string;
  employeeId: string;
  employee?: Employee;
  date: string;
  status: AttendanceStatus;
  checkInTime: string | null;
  checkOutTime: string | null;
  hoursWorked: number | null;
  overtimeHours: number | null;
  notes: string | null;
  ipAddress: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveType {
  id: string;
  name: string;
  code: string;
  description: string | null;
  defaultDays: number;
  isPaid: boolean;
  isCarryForward: boolean;
  maxCarryForwardDays: number | null;
  isActive: boolean;
  leaveBalances?: LeaveBalance[];
  leaveRequests?: LeaveRequest[];
  createdAt: string;
  updatedAt: string;
}

export interface LeaveBalance {
  id: string;
  employeeId: string;
  employee?: Employee;
  leaveTypeId: string;
  leaveType?: LeaveType;
  year: number;
  totalDays: number;
  usedDays: number;
  carriedForwardDays: number;
  /** Computed: totalDays + carriedForwardDays - usedDays */
  remainingDays: number;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employee?: Employee;
  leaveTypeId: string;
  leaveType?: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string | null;
  status: LeaveRequestStatus;
  approvedById: string | null;
  approvedBy?: Employee;
  approvedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OnboardingTemplate {
  id: string;
  name: string;
  description: string | null;
  departmentId: string | null;
  department?: Department;
  tasks: OnboardingTask[];
  isActive: boolean;
  progress?: OnboardingProgress[];
  createdAt: string;
  updatedAt: string;
}

export interface OnboardingTask {
  id: string;
  title: string;
  description: string | null;
  order: number;
  dueInDays: number;
  assigneeRole: string | null;
}

export interface OnboardingProgress {
  id: string;
  employeeId: string;
  employee?: Employee;
  templateId: string;
  template?: OnboardingTemplate;
  status: OnboardingStatus;
  startedAt: string | null;
  completedAt: string | null;
  taskProgress: TaskProgress[];
  createdAt: string;
  updatedAt: string;
}

export interface TaskProgress {
  taskId: string;
  title: string;
  completed: boolean;
  completedAt: string | null;
  completedById: string | null;
  notes: string | null;
}

export interface Skill {
  id: string;
  name: string;
  category: string;
  description: string | null;
  employeeSkills?: EmployeeSkill[];
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeSkill {
  id: string;
  employeeId: string;
  employee?: Employee;
  skillId: string;
  skill?: Skill;
  proficiency: SkillProficiency;
  yearsOfExperience: number | null;
  certifiedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Document {
  id: string;
  employeeId: string;
  employee?: Employee;
  name: string;
  type: DocumentType;
  fileUrl: string;
  fileSize: number | null;
  mimeType: string | null;
  description: string | null;
  uploadedById: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  employeeId: string | null;
  employee?: Employee;
  action: string;
  entity: string;
  entityId: string | null;
  details: Record<string, unknown> | null;
  performedById: string | null;
  performedBy?: Employee;
  ipAddress: string | null;
  createdAt: string;
}

// --- Dashboard Types ---

export interface DashboardOverview {
  totalEmployees: number;
  activeEmployees: number;
  onLeaveCount: number;
  newHiresThisMonth: number;
  departmentDistribution: DepartmentStat[];
  employeeTypeDistribution: TypeStat[];
  attendanceToday: AttendanceSummary;
  pendingLeaveRequests: number;
  upcomingBirthdays: BirthdayEntry[];
  recentActivity: ActivityLog[];
  headcountTrend: HeadcountEntry[];
  turnoverRate: number;
}

export interface DepartmentStat {
  departmentId: string;
  departmentName: string;
  count: number;
}

export interface TypeStat {
  type: EmployeeType;
  count: number;
}

export interface AttendanceSummary {
  present: number;
  absent: number;
  late: number;
  onLeave: number;
  total: number;
  rate: number;
}

export interface BirthdayEntry {
  employeeId: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  avatarUrl: string | null;
}

export interface HeadcountEntry {
  month: string;
  count: number;
}

// --- Report Types ---

export interface HeadcountReport {
  total: number;
  byDepartment: DepartmentStat[];
  byType: TypeStat[];
  byStatus: { status: EmployeeStatus; count: number }[];
  trend: HeadcountEntry[];
}

export interface AttendanceReport {
  period: string;
  averageRate: number;
  byDay: { date: string; rate: number; present: number; absent: number }[];
  byDepartment: { departmentName: string; rate: number }[];
}

export interface LeaveSummaryReport {
  totalRequests: number;
  approved: number;
  rejected: number;
  pending: number;
  byType: { leaveTypeName: string; count: number; totalDays: number }[];
  byDepartment: { departmentName: string; count: number }[];
}

export interface TurnoverReport {
  rate: number;
  terminated: number;
  hired: number;
  byMonth: { month: string; hired: number; terminated: number }[];
  byDepartment: { departmentName: string; rate: number }[];
}

export interface SkillsMatrixReport {
  skills: {
    skillName: string;
    category: string;
    totalEmployees: number;
    proficiencyBreakdown: { proficiency: SkillProficiency; count: number }[];
  }[];
}

// --- Form / Create / Update DTOs ---

export interface CreateEmployeeInput {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: Gender;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
  type: EmployeeType;
  departmentId: string;
  positionId: string;
  managerId?: string;
  hireDate: string;
  salary: number;
  salaryFrequency: SalaryFrequency;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelation?: string;
}

export interface UpdateEmployeeInput extends Partial<CreateEmployeeInput> {
  status?: EmployeeStatus;
  terminationDate?: string;
  avatarUrl?: string;
}

export interface CreateDepartmentInput {
  name: string;
  code: string;
  description?: string;
  parentId?: string;
  managerId?: string;
}

export interface UpdateDepartmentInput extends Partial<CreateDepartmentInput> {
  isActive?: boolean;
}

export interface CreatePositionInput {
  title: string;
  code: string;
  description?: string;
  departmentId: string;
  minSalary?: number;
  maxSalary?: number;
}

export interface UpdatePositionInput extends Partial<CreatePositionInput> {
  isActive?: boolean;
}

export interface CreateShiftInput {
  name: string;
  description?: string;
  date: string;
  startTime: string;
  endTime: string;
  breakDurationMinutes?: number;
  departmentId?: string;
  maxCapacity?: number;
}

export interface UpdateShiftInput extends Partial<CreateShiftInput> {
  status?: ShiftStatus;
}

export interface CreateLeaveRequestInput {
  employeeId: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  reason?: string;
}

export interface CreateLeaveTypeInput {
  name: string;
  code: string;
  description?: string;
  defaultDays: number;
  isPaid: boolean;
  isCarryForward?: boolean;
  maxCarryForwardDays?: number;
}

export interface UpdateLeaveTypeInput extends Partial<CreateLeaveTypeInput> {
  isActive?: boolean;
}

export interface CreateOnboardingTemplateInput {
  name: string;
  description?: string;
  departmentId?: string;
  tasks: Omit<OnboardingTask, 'id'>[];
}

export interface UpdateOnboardingTemplateInput extends Partial<CreateOnboardingTemplateInput> {
  isActive?: boolean;
}

export interface CreateSkillInput {
  name: string;
  category: string;
  description?: string;
}

export interface UpdateSkillInput extends Partial<CreateSkillInput> {}

export interface AddEmployeeSkillInput {
  employeeId: string;
  skillId: string;
  proficiency: SkillProficiency;
  yearsOfExperience?: number;
  notes?: string;
}

export interface UpdateEmployeeSkillInput {
  proficiency?: SkillProficiency;
  yearsOfExperience?: number;
  certifiedAt?: string;
  notes?: string;
}
