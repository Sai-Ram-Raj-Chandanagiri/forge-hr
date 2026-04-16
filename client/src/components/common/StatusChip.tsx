import React from 'react';
import Chip from '@mui/material/Chip';

type ChipColor = 'success' | 'warning' | 'error' | 'info' | 'default' | 'primary' | 'secondary';

const DEFAULT_STATUS_MAP: Record<string, ChipColor> = {
  // Employee statuses
  ACTIVE: 'success',
  active: 'success',
  INACTIVE: 'default',
  inactive: 'default',
  ON_LEAVE: 'warning',
  on_leave: 'warning',
  TERMINATED: 'error',
  terminated: 'error',
  PROBATION: 'info',
  probation: 'info',

  // Leave statuses
  PENDING: 'warning',
  pending: 'warning',
  APPROVED: 'success',
  approved: 'success',
  REJECTED: 'error',
  rejected: 'error',
  CANCELLED: 'default',
  cancelled: 'default',

  // Attendance statuses
  PRESENT: 'success',
  present: 'success',
  ABSENT: 'error',
  absent: 'error',
  LATE: 'warning',
  late: 'warning',
  HALF_DAY: 'info',
  half_day: 'info',

  // Shift statuses
  SCHEDULED: 'info',
  scheduled: 'info',
  IN_PROGRESS: 'primary',
  in_progress: 'primary',
  COMPLETED: 'success',
  completed: 'success',

  // Onboarding
  NOT_STARTED: 'default',
  not_started: 'default',
  OVERDUE: 'error',
  overdue: 'error',
};

interface StatusChipProps {
  status: string;
  size?: 'small' | 'medium';
  statusMap?: Record<string, ChipColor>;
}

const StatusChip: React.FC<StatusChipProps> = ({
  status,
  size = 'small',
  statusMap,
}) => {
  const map = statusMap ?? DEFAULT_STATUS_MAP;
  const color: ChipColor = (map[status] || 'default') as ChipColor;

  const label = status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <Chip
      label={label}
      size={size}
      color={color}
      variant="filled"
      sx={{ fontWeight: 600, fontSize: size === 'small' ? '0.75rem' : '0.8125rem' }}
    />
  );
};

export default StatusChip;
