import type {
  EmployeeStatus,
  EmployeeType,
  LeaveRequestStatus,
  AttendanceStatus,
  SkillProficiency,
  ShiftStatus,
  ShiftAssignmentStatus,
  OnboardingStatus,
} from '../types';

// --- Employee Status Colors ---
export const EMPLOYEE_STATUS_COLORS: Record<EmployeeStatus, 'success' | 'warning' | 'error' | 'default'> = {
  ACTIVE: 'success',
  ON_LEAVE: 'warning',
  TERMINATED: 'error',
  SUSPENDED: 'default',
};

// --- Employee Type Labels ---
export const EMPLOYEE_TYPE_LABELS: Record<EmployeeType, string> = {
  FULL_TIME: 'Full-Time',
  PART_TIME: 'Part-Time',
  CONTRACT: 'Contract',
  INTERN: 'Intern',
  VOLUNTEER: 'Volunteer',
};

// --- Leave Request Status Colors ---
export const LEAVE_STATUS_COLORS: Record<LeaveRequestStatus, 'warning' | 'success' | 'error' | 'default'> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'error',
  CANCELLED: 'default',
};

// --- Attendance Status Colors ---
export const ATTENDANCE_STATUS_COLORS: Record<AttendanceStatus, 'success' | 'error' | 'warning' | 'info' | 'default'> = {
  PRESENT: 'success',
  ABSENT: 'error',
  LATE: 'warning',
  HALF_DAY: 'info',
  HOLIDAY: 'default',
  WEEKEND: 'default',
};

// --- Skill Proficiency Colors ---
export const SKILL_PROFICIENCY_COLORS: Record<SkillProficiency, 'default' | 'info' | 'primary' | 'success'> = {
  BEGINNER: 'default',
  INTERMEDIATE: 'info',
  ADVANCED: 'primary',
  EXPERT: 'success',
};

// --- Shift Status Colors ---
export const SHIFT_STATUS_COLORS: Record<ShiftStatus, 'info' | 'warning' | 'success' | 'error'> = {
  SCHEDULED: 'info',
  IN_PROGRESS: 'warning',
  COMPLETED: 'success',
  CANCELLED: 'error',
};

// --- Shift Assignment Status Colors ---
export const SHIFT_ASSIGNMENT_STATUS_COLORS: Record<ShiftAssignmentStatus, 'info' | 'success' | 'error' | 'warning' | 'default'> = {
  ASSIGNED: 'info',
  CONFIRMED: 'success',
  DECLINED: 'error',
  NO_SHOW: 'warning',
  COMPLETED: 'default',
};

// --- Onboarding Status Colors ---
export const ONBOARDING_STATUS_COLORS: Record<OnboardingStatus, 'default' | 'warning' | 'success'> = {
  NOT_STARTED: 'default',
  IN_PROGRESS: 'warning',
  COMPLETED: 'success',
};

// --- Proficiency Labels ---
export const SKILL_PROFICIENCY_LABELS: Record<SkillProficiency, string> = {
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
  EXPERT: 'Expert',
};

// --- Pagination Defaults ---
export const DEFAULT_PAGE_SIZE = 25;
export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
