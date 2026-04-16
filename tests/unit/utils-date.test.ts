import { describe, it, expect } from 'vitest';
import {
  calculateWeekdays,
  calculateHoursWorked,
  determineAttendanceStatus,
  parseTime,
  startOfDay,
  endOfDay,
  formatDateForDB,
} from '../../src/utils/date.js';

describe('calculateWeekdays', () => {
  it('counts a single weekday as 1', () => {
    // Wednesday 2025-01-15
    const day = new Date('2025-01-15T12:00:00Z');
    expect(calculateWeekdays(day, day)).toBe(1);
  });

  it('counts a single weekend day as 0', () => {
    // Saturday 2025-01-18
    const sat = new Date('2025-01-18T12:00:00Z');
    expect(calculateWeekdays(sat, sat)).toBe(0);
  });

  it('counts a full work week (Mon-Fri) as 5', () => {
    const monday = new Date('2025-01-13T00:00:00');
    const friday = new Date('2025-01-17T00:00:00');
    expect(calculateWeekdays(monday, friday)).toBe(5);
  });

  it('counts a full week (Mon-Sun) as 5', () => {
    const monday = new Date('2025-01-13T00:00:00');
    const sunday = new Date('2025-01-19T00:00:00');
    expect(calculateWeekdays(monday, sunday)).toBe(5);
  });

  it('skips weekends within a longer range', () => {
    // 2025-01-13 (Mon) to 2025-01-24 (Fri) = 10 weekdays
    const start = new Date('2025-01-13T00:00:00');
    const end = new Date('2025-01-24T00:00:00');
    expect(calculateWeekdays(start, end)).toBe(10);
  });
});

describe('calculateHoursWorked', () => {
  it('calculates simple 8-hour day with no overtime', () => {
    const checkIn = new Date('2025-01-15T09:00:00Z');
    const checkOut = new Date('2025-01-15T17:00:00Z');
    const result = calculateHoursWorked(checkIn, checkOut);
    expect(result.hoursWorked).toBe(8);
    expect(result.overtimeHours).toBe(0);
  });

  it('calculates overtime when working more than 8 hours', () => {
    const checkIn = new Date('2025-01-15T09:00:00Z');
    const checkOut = new Date('2025-01-15T19:30:00Z');
    const result = calculateHoursWorked(checkIn, checkOut);
    expect(result.hoursWorked).toBe(10.5);
    expect(result.overtimeHours).toBe(2.5);
  });

  it('rounds to two decimal places', () => {
    const checkIn = new Date('2025-01-15T09:00:00Z');
    const checkOut = new Date('2025-01-15T13:20:00Z'); // 4h 20m = 4.333...
    const result = calculateHoursWorked(checkIn, checkOut);
    expect(result.hoursWorked).toBe(4.33);
    expect(result.overtimeHours).toBe(0);
  });

  it('returns zero hours when checkout equals checkin', () => {
    const t = new Date('2025-01-15T09:00:00Z');
    const result = calculateHoursWorked(t, t);
    expect(result.hoursWorked).toBe(0);
    expect(result.overtimeHours).toBe(0);
  });

  it('clamps negative diffs to zero', () => {
    const checkIn = new Date('2025-01-15T17:00:00Z');
    const checkOut = new Date('2025-01-15T09:00:00Z');
    const result = calculateHoursWorked(checkIn, checkOut);
    expect(result.hoursWorked).toBe(0);
    expect(result.overtimeHours).toBe(0);
  });
});

describe('determineAttendanceStatus', () => {
  it('returns PRESENT when checking in on time', () => {
    const checkIn = new Date('2025-01-15T09:00:00');
    expect(determineAttendanceStatus(checkIn, '09:00')).toBe('PRESENT');
  });

  it('returns PRESENT when within the late threshold (15 min default)', () => {
    const checkIn = new Date('2025-01-15T09:14:00');
    expect(determineAttendanceStatus(checkIn, '09:00')).toBe('PRESENT');
  });

  it('returns LATE when beyond the late threshold', () => {
    const checkIn = new Date('2025-01-15T09:30:00');
    expect(determineAttendanceStatus(checkIn, '09:00')).toBe('LATE');
  });

  it('uses default work start time when none is provided', () => {
    const checkIn = new Date('2025-01-15T08:30:00');
    // Default is 09:00, so 08:30 is early -> PRESENT
    expect(determineAttendanceStatus(checkIn)).toBe('PRESENT');
  });
});

describe('parseTime', () => {
  it('parses HH:MM into a date with given reference', () => {
    const ref = new Date('2025-01-15T00:00:00');
    const result = parseTime('14:30', ref);
    expect(result.getHours()).toBe(14);
    expect(result.getMinutes()).toBe(30);
    expect(result.getFullYear()).toBe(2025);
    expect(result.getMonth()).toBe(0);
    expect(result.getDate()).toBe(15);
  });

  it('handles single-digit hours', () => {
    const ref = new Date('2025-01-15T00:00:00');
    const result = parseTime('9:05', ref);
    expect(result.getHours()).toBe(9);
    expect(result.getMinutes()).toBe(5);
  });
});

describe('startOfDay / endOfDay', () => {
  it('startOfDay returns 00:00:00.000', () => {
    const d = new Date('2025-01-15T13:45:30.123');
    const start = startOfDay(d);
    expect(start.getHours()).toBe(0);
    expect(start.getMinutes()).toBe(0);
    expect(start.getSeconds()).toBe(0);
    expect(start.getMilliseconds()).toBe(0);
  });

  it('endOfDay returns 23:59:59.999', () => {
    const d = new Date('2025-01-15T13:45:30.123');
    const end = endOfDay(d);
    expect(end.getHours()).toBe(23);
    expect(end.getMinutes()).toBe(59);
    expect(end.getSeconds()).toBe(59);
    expect(end.getMilliseconds()).toBe(999);
  });

  it('does not mutate the input date', () => {
    const d = new Date('2025-01-15T13:45:30');
    const original = d.getTime();
    startOfDay(d);
    endOfDay(d);
    expect(d.getTime()).toBe(original);
  });
});

describe('formatDateForDB', () => {
  it('returns ISO string', () => {
    const d = new Date('2025-01-15T13:45:30.000Z');
    expect(formatDateForDB(d)).toBe('2025-01-15T13:45:30.000Z');
  });
});
