export const LATE_THRESHOLD_MINUTES = parseInt(process.env.LATE_THRESHOLD_MINUTES || '15', 10);
export const OVERTIME_THRESHOLD_HOURS = parseInt(process.env.OVERTIME_THRESHOLD_HOURS || '8', 10);
export const MAX_CARRY_FORWARD_DAYS = parseInt(process.env.MAX_CARRY_FORWARD_DAYS || '5', 10);
export const DEFAULT_WORK_START_TIME = process.env.DEFAULT_WORK_START_TIME || '09:00';
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
