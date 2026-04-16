import { format, parseISO } from 'date-fns';

function toDate(date: string | Date): Date {
  return typeof date === 'string' ? parseISO(date) : date;
}

/** Format to "Jan 5, 2025" */
export function formatDate(date: string | Date): string {
  return format(toDate(date), 'MMM d, yyyy');
}

/** Format to "Jan 5, 2025 2:30 PM" */
export function formatDateTime(date: string | Date): string {
  return format(toDate(date), 'MMM d, yyyy h:mm a');
}

/** Format to "2:30 PM" */
export function formatTime(date: string | Date): string {
  return format(toDate(date), 'h:mm a');
}

/** Format to "$1,234.56" */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Format to "92.5%" */
export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

/** Get initials from first and last name: "JD" */
export function getInitials(firstName: string, lastName: string): string {
  return `${(firstName[0] || '').toUpperCase()}${(lastName[0] || '').toUpperCase()}`;
}
