import {
  LATE_THRESHOLD_MINUTES,
  OVERTIME_THRESHOLD_HOURS,
  DEFAULT_WORK_START_TIME,
} from '../config/constants.js';

/**
 * Count weekdays (Mon-Fri) between two dates, inclusive of both start and end.
 */
export function calculateWeekdays(startDate: Date, endDate: Date): number {
  let count = 0;
  const current = new Date(startDate);
  current.setHours(0, 0, 0, 0);

  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);

  while (current <= end) {
    const day = current.getDay();
    if (day !== 0 && day !== 6) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }

  return count;
}

/**
 * Calculate hours worked and overtime hours from check-in and check-out times.
 */
export function calculateHoursWorked(
  checkIn: Date,
  checkOut: Date,
): { hoursWorked: number; overtimeHours: number } {
  const diffMs = checkOut.getTime() - checkIn.getTime();
  const hoursWorked = Math.max(0, diffMs / (1000 * 60 * 60));
  const overtimeHours = Math.max(0, hoursWorked - OVERTIME_THRESHOLD_HOURS);

  return {
    hoursWorked: Math.round(hoursWorked * 100) / 100,
    overtimeHours: Math.round(overtimeHours * 100) / 100,
  };
}

/**
 * Determine attendance status based on check-in time relative to shift start.
 * Returns 'LATE' if check-in exceeds the late threshold, otherwise 'PRESENT'.
 */
export function determineAttendanceStatus(
  checkInTime: Date,
  shiftStartTime?: string,
): 'LATE' | 'PRESENT' {
  const shiftStart = shiftStartTime || DEFAULT_WORK_START_TIME;
  const expectedStart = parseTime(shiftStart, checkInTime);

  const diffMs = checkInTime.getTime() - expectedStart.getTime();
  const diffMinutes = diffMs / (1000 * 60);

  return diffMinutes > LATE_THRESHOLD_MINUTES ? 'LATE' : 'PRESENT';
}

/**
 * Parse a time string like '09:00' or '14:30' into a Date, using a reference date
 * for the year/month/day components.
 */
export function parseTime(timeStr: string, referenceDate: Date): Date {
  const parts = timeStr.split(':');
  const hours = parseInt(parts[0] || '0', 10);
  const minutes = parseInt(parts[1] || '0', 10);

  const result = new Date(referenceDate);
  result.setHours(hours, minutes, 0, 0);
  return result;
}

/**
 * Get the start of a day (00:00:00.000).
 */
export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

/**
 * Get the end of a day (23:59:59.999).
 */
export function endOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
}

/**
 * Format a Date to an ISO string suitable for Prisma DateTime fields.
 */
export function formatDateForDB(date: Date): string {
  return date.toISOString();
}
