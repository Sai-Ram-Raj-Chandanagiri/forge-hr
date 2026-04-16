import React, { useState } from 'react';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid2';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import LoginIcon from '@mui/icons-material/Login';
import LogoutIcon from '@mui/icons-material/Logout';
import PeopleIcon from '@mui/icons-material/People';
import PersonOffIcon from '@mui/icons-material/PersonOff';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import BeachAccessIcon from '@mui/icons-material/BeachAccess';
import BarChartIcon from '@mui/icons-material/BarChart';
import PageHeader from '../components/common/PageHeader';
import DataTable, { type DataTableColumn } from '../components/common/DataTable';
import StatCard from '../components/common/StatCard';
import StatusChip from '../components/common/StatusChip';
import {
  useAttendanceList,
  useTodayAttendance,
  useAttendanceSummary,
  useCheckIn,
  useCheckOut,
} from '../hooks/useAttendance';
import { useDepartments } from '../hooks/useDepartments';
import { useEmployees } from '../hooks/useEmployees';
import { formatDate, formatTime } from '../utils/format';
import { DEFAULT_PAGE_SIZE } from '../utils/constants';
import type { Attendance, AttendanceStatus } from '../types';

const ATTENDANCE_STATUSES: AttendanceStatus[] = ['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'HOLIDAY', 'WEEKEND'];

const AttendancePage: React.FC = () => {
  // --- State ---
  const [tab, setTab] = useState(0);
  const [todayDeptFilter, setTodayDeptFilter] = useState<string>('');

  // History filters
  const [histPage, setHistPage] = useState(0);
  const [histPageSize, setHistPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [histStartDate, setHistStartDate] = useState('');
  const [histEndDate, setHistEndDate] = useState('');
  const [histEmployee, setHistEmployee] = useState('');
  const [histDept, setHistDept] = useState('');
  const [histStatus, setHistStatus] = useState<string>('');
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Summary dialog
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summaryStartDate, setSummaryStartDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [summaryEndDate, setSummaryEndDate] = useState(() => {
    const d = new Date();
    return d.toISOString().split('T')[0]!;
  });

  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  // --- Queries ---
  const { data: todayData, isLoading: todayLoading } = useTodayAttendance({
    departmentId: todayDeptFilter || undefined,
  });
  const { data: historyData, isLoading: historyLoading } = useAttendanceList({
    page: histPage + 1,
    pageSize: histPageSize,
    sortBy,
    sortOrder,
    startDate: histStartDate || undefined,
    endDate: histEndDate || undefined,
    employeeId: histEmployee || undefined,
    status: (histStatus as AttendanceStatus) || undefined,
  });
  const { data: summaryData } = useAttendanceSummary({
    startDate: summaryStartDate,
    endDate: summaryEndDate,
    departmentId: histDept || undefined,
  });
  const { data: departmentsData } = useDepartments({ pageSize: 200 });
  const { data: employeesData } = useEmployees({ pageSize: 500 });
  const checkIn = useCheckIn();
  const checkOut = useCheckOut();

  const departments = departmentsData?.data ?? [];
  const employees = employeesData?.data ?? [];
  const todayRecords = todayData?.data ?? [];
  const historyRecords = historyData?.data ?? [];
  const histTotal = historyData?.meta?.total ?? historyRecords.length;
  const summary = summaryData?.data;

  const showSnackbar = (message: string, severity: 'success' | 'error' = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  // Compute today's stats from today's records
  const todayStats = {
    present: todayRecords.filter((r) => r.status === 'PRESENT').length,
    absent: todayRecords.filter((r) => r.status === 'ABSENT').length,
    late: todayRecords.filter((r) => r.status === 'LATE').length,
    onLeave: todayRecords.filter((r) => r.status === 'HOLIDAY').length,
  };

  // --- Handlers ---
  const handleCheckIn = async (employeeId: string) => {
    try {
      await checkIn.mutateAsync({ employeeId });
      showSnackbar('Checked in successfully');
    } catch {
      showSnackbar('Check in failed', 'error');
    }
  };

  const handleCheckOut = async (employeeId: string) => {
    try {
      await checkOut.mutateAsync({ employeeId });
      showSnackbar('Checked out successfully');
    } catch {
      showSnackbar('Check out failed', 'error');
    }
  };

  const handleHistSort = (columnId: string) => {
    setSortOrder((prev) => (sortBy === columnId && prev === 'asc' ? 'desc' : 'asc'));
    setSortBy(columnId);
  };

  // --- Today Columns ---
  const todayColumns: DataTableColumn<Attendance>[] = [
    {
      id: 'employee',
      label: 'Name',
      sortable: true,
      render: (row) =>
        row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : '-',
    },
    {
      id: 'department',
      label: 'Department',
      render: (row) => row.employee?.department?.name ?? '-',
    },
    {
      id: 'checkInTime',
      label: 'Check In',
      render: (row) => (row.checkInTime ? formatTime(row.checkInTime) : '-'),
    },
    {
      id: 'checkOutTime',
      label: 'Check Out',
      render: (row) => (row.checkOutTime ? formatTime(row.checkOutTime) : '-'),
    },
    {
      id: 'status',
      label: 'Status',
      render: (row) => <StatusChip status={row.status} />,
    },
    {
      id: 'hoursWorked',
      label: 'Hours',
      render: (row) => (row.hoursWorked != null ? `${row.hoursWorked.toFixed(1)}h` : '-'),
    },
    {
      id: 'actions',
      label: 'Actions',
      render: (row) => (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Tooltip title="Check In">
            <span>
              <IconButton
                size="small"
                color="success"
                onClick={(e) => { e.stopPropagation(); handleCheckIn(row.employeeId); }}
                disabled={!!row.checkInTime || checkIn.isPending}
              >
                <LoginIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Check Out">
            <span>
              <IconButton
                size="small"
                color="warning"
                onClick={(e) => { e.stopPropagation(); handleCheckOut(row.employeeId); }}
                disabled={!row.checkInTime || !!row.checkOutTime || checkOut.isPending}
              >
                <LogoutIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      ),
    },
  ];

  // --- History Columns ---
  const historyColumns: DataTableColumn<Attendance>[] = [
    {
      id: 'employee',
      label: 'Employee',
      sortable: true,
      render: (row) =>
        row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : '-',
    },
    {
      id: 'date',
      label: 'Date',
      sortable: true,
      render: (row) => formatDate(row.date),
    },
    {
      id: 'checkInTime',
      label: 'Check In',
      render: (row) => (row.checkInTime ? formatTime(row.checkInTime) : '-'),
    },
    {
      id: 'checkOutTime',
      label: 'Check Out',
      render: (row) => (row.checkOutTime ? formatTime(row.checkOutTime) : '-'),
    },
    {
      id: 'status',
      label: 'Status',
      render: (row) => <StatusChip status={row.status} />,
    },
    {
      id: 'hoursWorked',
      label: 'Hours',
      render: (row) => (row.hoursWorked != null ? `${row.hoursWorked.toFixed(1)}h` : '-'),
    },
    {
      id: 'overtimeHours',
      label: 'Overtime',
      render: (row) => (row.overtimeHours != null && row.overtimeHours > 0 ? `${row.overtimeHours.toFixed(1)}h` : '-'),
    },
  ];

  return (
    <Box>
      <PageHeader title="Attendance" subtitle="Track and manage employee attendance" />

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        <Tab label="Today" />
        <Tab label="History" />
      </Tabs>

      {/* ===== TODAY TAB ===== */}
      {tab === 0 && (
        <>
          {/* Stats */}
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard
                title="Present"
                value={todayStats.present}
                icon={<PeopleIcon />}
                color="success"
                loading={todayLoading}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard
                title="Absent"
                value={todayStats.absent}
                icon={<PersonOffIcon />}
                color="error"
                loading={todayLoading}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard
                title="Late"
                value={todayStats.late}
                icon={<AccessTimeIcon />}
                color="warning"
                loading={todayLoading}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard
                title="On Leave"
                value={todayStats.onLeave}
                icon={<BeachAccessIcon />}
                color="info"
                loading={todayLoading}
              />
            </Grid>
          </Grid>

          {/* Department filter */}
          <Box sx={{ mb: 2 }}>
            <FormControl size="small" sx={{ minWidth: 200 }}>
              <InputLabel>Department</InputLabel>
              <Select
                value={todayDeptFilter}
                onChange={(e) => setTodayDeptFilter(e.target.value)}
                label="Department"
              >
                <MenuItem value="">All Departments</MenuItem>
                {departments.map((d) => (
                  <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          <DataTable<Attendance>
            columns={todayColumns}
            data={todayRecords}
            loading={todayLoading}
            page={0}
            pageSize={todayRecords.length || 25}
            total={todayRecords.length}
            onPageChange={() => {}}
            onPageSizeChange={() => {}}
            emptyMessage="No attendance records for today"
          />
        </>
      )}

      {/* ===== HISTORY TAB ===== */}
      {tab === 1 && (
        <>
          {/* Filters */}
          <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              label="Start Date"
              type="date"
              size="small"
              value={histStartDate}
              onChange={(e) => { setHistStartDate(e.target.value); setHistPage(0); }}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ width: 170 }}
            />
            <TextField
              label="End Date"
              type="date"
              size="small"
              value={histEndDate}
              onChange={(e) => { setHistEndDate(e.target.value); setHistPage(0); }}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ width: 170 }}
            />
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Employee</InputLabel>
              <Select
                value={histEmployee}
                onChange={(e) => { setHistEmployee(e.target.value); setHistPage(0); }}
                label="Employee"
              >
                <MenuItem value="">All Employees</MenuItem>
                {employees.map((emp) => (
                  <MenuItem key={emp.id} value={emp.id}>
                    {emp.firstName} {emp.lastName}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Department</InputLabel>
              <Select
                value={histDept}
                onChange={(e) => { setHistDept(e.target.value); setHistPage(0); }}
                label="Department"
              >
                <MenuItem value="">All</MenuItem>
                {departments.map((d) => (
                  <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>Status</InputLabel>
              <Select
                value={histStatus}
                onChange={(e) => { setHistStatus(e.target.value); setHistPage(0); }}
                label="Status"
              >
                <MenuItem value="">All</MenuItem>
                {ATTENDANCE_STATUSES.map((s) => (
                  <MenuItem key={s} value={s}>
                    {s.replace(/_/g, ' ')}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button
              variant="outlined"
              startIcon={<BarChartIcon />}
              onClick={() => setSummaryOpen(true)}
              size="small"
            >
              Monthly Summary
            </Button>
          </Box>

          <DataTable<Attendance>
            columns={historyColumns}
            data={historyRecords}
            loading={historyLoading}
            page={histPage}
            pageSize={histPageSize}
            total={histTotal}
            onPageChange={setHistPage}
            onPageSizeChange={setHistPageSize}
            onSort={handleHistSort}
            sortBy={sortBy}
            sortOrder={sortOrder}
            emptyMessage="No attendance records found"
          />
        </>
      )}

      {/* Monthly Summary Dialog */}
      <Dialog open={summaryOpen} onClose={() => setSummaryOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Attendance Summary</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', gap: 2, mb: 3, pt: 1 }}>
            <TextField
              label="From"
              type="date"
              size="small"
              value={summaryStartDate}
              onChange={(e) => setSummaryStartDate(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
            />
            <TextField
              label="To"
              type="date"
              size="small"
              value={summaryEndDate}
              onChange={(e) => setSummaryEndDate(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
            />
          </Box>

          {summary ? (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Metric</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>Value</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  <TableRow>
                    <TableCell>Total Employees</TableCell>
                    <TableCell align="right">{summary.total}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Present</TableCell>
                    <TableCell align="right">{summary.present}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Absent</TableCell>
                    <TableCell align="right">{summary.absent}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Late</TableCell>
                    <TableCell align="right">{summary.late}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>On Leave</TableCell>
                    <TableCell align="right">{summary.onLeave}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Attendance Rate</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>
                      {(summary.rate * 100).toFixed(1)}%
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
              Select a date range to view summary.
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setSummaryOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
          severity={snackbar.severity}
          variant="filled"
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default AttendancePage;
