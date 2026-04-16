import React, { useState, useMemo } from 'react';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid2';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import LinearProgress from '@mui/material/LinearProgress';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Chip from '@mui/material/Chip';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import Skeleton from '@mui/material/Skeleton';
import AddIcon from '@mui/icons-material/Add';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import DeleteIcon from '@mui/icons-material/Delete';
import PageHeader from '../components/common/PageHeader';
import DataTable, { type DataTableColumn } from '../components/common/DataTable';
import StatusChip from '../components/common/StatusChip';
import ConfirmDialog from '../components/common/ConfirmDialog';
import {
  useLeaveRequests,
  useLeaveBalances,
  useLeaveTypes,
  useCreateLeaveRequest,
  useApproveLeaveRequest,
  useRejectLeaveRequest,
  useCancelLeaveRequest,
} from '../hooks/useLeaves';
import { useEmployees } from '../hooks/useEmployees';
import { formatDate } from '../utils/format';
import { DEFAULT_PAGE_SIZE } from '../utils/constants';
import type { LeaveRequest, LeaveRequestStatus, CreateLeaveRequestInput, LeaveBalance } from '../types';

const LEAVE_STATUSES: LeaveRequestStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];

// Predefined colors for leave type indicators
const LEAVE_TYPE_COLORS = [
  '#2196f3', '#4caf50', '#ff9800', '#e91e63', '#9c27b0',
  '#00bcd4', '#ff5722', '#607d8b', '#795548', '#3f51b5',
];

const LeavesPage: React.FC = () => {
  // --- State ---
  const [tab, setTab] = useState(0);

  // Leave requests filters
  const [reqPage, setReqPage] = useState(0);
  const [reqPageSize, setReqPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [reqStatus, setReqStatus] = useState<string>('');
  const [reqEmployee, setReqEmployee] = useState<string>('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Approval queue
  const [approvalPage, setApprovalPage] = useState(0);
  const [approvalPageSize, setApprovalPageSize] = useState(DEFAULT_PAGE_SIZE);

  // Dialogs
  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [rejectNotes, setRejectNotes] = useState('');

  // Request form
  const [form, setForm] = useState({
    employeeId: '',
    leaveTypeId: '',
    startDate: '',
    endDate: '',
    reason: '',
  });

  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  // --- Queries ---
  const { data: requestsData, isLoading: reqLoading } = useLeaveRequests({
    page: reqPage + 1,
    pageSize: reqPageSize,
    sortBy,
    sortOrder,
    status: (reqStatus as LeaveRequestStatus) || undefined,
    employeeId: reqEmployee || undefined,
  });
  const { data: pendingData, isLoading: pendingLoading } = useLeaveRequests({
    page: approvalPage + 1,
    pageSize: approvalPageSize,
    status: 'PENDING',
  });
  const { data: balancesData, isLoading: balancesLoading } = useLeaveBalances({
    year: new Date().getFullYear(),
  });
  const { data: leaveTypesData } = useLeaveTypes();
  const { data: employeesData } = useEmployees({ pageSize: 500 });

  const createRequest = useCreateLeaveRequest();
  const approveRequest = useApproveLeaveRequest();
  const rejectRequest = useRejectLeaveRequest();
  const cancelRequest = useCancelLeaveRequest();

  const requests = requestsData?.data ?? [];
  const reqTotal = requestsData?.meta?.total ?? requests.length;
  const pendingRequests = pendingData?.data ?? [];
  const pendingTotal = pendingData?.meta?.total ?? pendingRequests.length;
  const balances = balancesData?.data ?? [];
  const leaveTypes = leaveTypesData?.data ?? [];
  const employees = employeesData?.data ?? [];

  const showSnackbar = (message: string, severity: 'success' | 'error' = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  // --- Calculate days between dates ---
  const calculatedDays = useMemo(() => {
    if (!form.startDate || !form.endDate) return 0;
    const start = new Date(form.startDate);
    const end = new Date(form.endDate);
    if (end < start) return 0;
    const diffMs = end.getTime() - start.getTime();
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24)) + 1;
  }, [form.startDate, form.endDate]);

  // Selected leave type balance for form
  const selectedBalance = useMemo(() => {
    if (!form.employeeId || !form.leaveTypeId) return null;
    return balances.find(
      (b) => b.employeeId === form.employeeId && b.leaveTypeId === form.leaveTypeId,
    ) ?? null;
  }, [form.employeeId, form.leaveTypeId, balances]);

  // --- Group balances by leave type for the cards ---
  const groupedBalances = useMemo(() => {
    const map = new Map<string, { typeName: string; totalDays: number; usedDays: number; remainingDays: number }>();
    for (const b of balances) {
      const typeName = b.leaveType?.name ?? 'Unknown';
      const existing = map.get(b.leaveTypeId);
      if (existing) {
        existing.totalDays += b.totalDays + b.carriedForwardDays;
        existing.usedDays += b.usedDays;
        existing.remainingDays += b.remainingDays;
      } else {
        map.set(b.leaveTypeId, {
          typeName,
          totalDays: b.totalDays + b.carriedForwardDays,
          usedDays: b.usedDays,
          remainingDays: b.remainingDays,
        });
      }
    }
    return Array.from(map.entries());
  }, [balances]);

  // --- Handlers ---
  const handleSort = (columnId: string) => {
    setSortOrder((prev) => (sortBy === columnId && prev === 'asc' ? 'desc' : 'asc'));
    setSortBy(columnId);
  };

  const openRequestDialog = () => {
    setForm({ employeeId: '', leaveTypeId: '', startDate: '', endDate: '', reason: '' });
    setRequestDialogOpen(true);
  };

  const handleCreateRequest = async () => {
    try {
      const data: CreateLeaveRequestInput = {
        employeeId: form.employeeId,
        leaveTypeId: form.leaveTypeId,
        startDate: form.startDate,
        endDate: form.endDate,
        reason: form.reason || undefined,
      };
      await createRequest.mutateAsync(data);
      showSnackbar('Leave request submitted');
      setRequestDialogOpen(false);
    } catch {
      showSnackbar('Failed to submit leave request', 'error');
    }
  };

  const handleApprove = async () => {
    if (!selectedRequest) return;
    try {
      await approveRequest.mutateAsync(selectedRequest.id);
      showSnackbar('Leave request approved');
    } catch {
      showSnackbar('Failed to approve request', 'error');
    } finally {
      setApproveDialogOpen(false);
      setSelectedRequest(null);
    }
  };

  const handleReject = async () => {
    if (!selectedRequest) return;
    try {
      await rejectRequest.mutateAsync({ id: selectedRequest.id, reason: rejectNotes || undefined });
      showSnackbar('Leave request rejected');
    } catch {
      showSnackbar('Failed to reject request', 'error');
    } finally {
      setRejectDialogOpen(false);
      setSelectedRequest(null);
      setRejectNotes('');
    }
  };

  const handleCancel = async () => {
    if (!selectedRequest) return;
    try {
      await cancelRequest.mutateAsync(selectedRequest.id);
      showSnackbar('Leave request cancelled');
    } catch {
      showSnackbar('Failed to cancel request', 'error');
    } finally {
      setCancelDialogOpen(false);
      setSelectedRequest(null);
    }
  };

  // --- Table Columns (Requests) ---
  const requestColumns: DataTableColumn<LeaveRequest>[] = [
    {
      id: 'employee',
      label: 'Employee',
      sortable: true,
      render: (row) =>
        row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : '-',
    },
    {
      id: 'leaveType',
      label: 'Leave Type',
      render: (row) => {
        const idx = leaveTypes.findIndex((t) => t.id === row.leaveTypeId);
        const color = LEAVE_TYPE_COLORS[idx % LEAVE_TYPE_COLORS.length] ?? '#9e9e9e';
        return (
          <Chip
            label={row.leaveType?.name ?? '-'}
            size="small"
            sx={{ bgcolor: color, color: '#fff', fontWeight: 600 }}
          />
        );
      },
    },
    {
      id: 'startDate',
      label: 'Start Date',
      sortable: true,
      render: (row) => formatDate(row.startDate),
    },
    {
      id: 'endDate',
      label: 'End Date',
      render: (row) => formatDate(row.endDate),
    },
    {
      id: 'totalDays',
      label: 'Days',
      render: (row) => row.totalDays,
    },
    {
      id: 'status',
      label: 'Status',
      render: (row) => <StatusChip status={row.status} />,
    },
    {
      id: 'actions',
      label: 'Actions',
      render: (row) => (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          {row.status === 'PENDING' && (
            <Tooltip title="Cancel">
              <IconButton
                size="small"
                color="error"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedRequest(row);
                  setCancelDialogOpen(true);
                }}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      ),
    },
  ];

  // --- Table Columns (Approval Queue) ---
  const approvalColumns: DataTableColumn<LeaveRequest>[] = [
    {
      id: 'employee',
      label: 'Employee',
      render: (row) =>
        row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : '-',
    },
    {
      id: 'leaveType',
      label: 'Leave Type',
      render: (row) => {
        const idx = leaveTypes.findIndex((t) => t.id === row.leaveTypeId);
        const color = LEAVE_TYPE_COLORS[idx % LEAVE_TYPE_COLORS.length] ?? '#9e9e9e';
        return (
          <Chip
            label={row.leaveType?.name ?? '-'}
            size="small"
            sx={{ bgcolor: color, color: '#fff', fontWeight: 600 }}
          />
        );
      },
    },
    {
      id: 'startDate',
      label: 'Start',
      render: (row) => formatDate(row.startDate),
    },
    {
      id: 'endDate',
      label: 'End',
      render: (row) => formatDate(row.endDate),
    },
    {
      id: 'totalDays',
      label: 'Days',
      render: (row) => row.totalDays,
    },
    {
      id: 'reason',
      label: 'Reason',
      render: (row) => (
        <Typography variant="body2" noWrap sx={{ maxWidth: 200 }}>
          {row.reason ?? '-'}
        </Typography>
      ),
    },
    {
      id: 'actions',
      label: 'Actions',
      render: (row) => (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Tooltip title="Approve">
            <IconButton
              size="small"
              color="success"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedRequest(row);
                setApproveDialogOpen(true);
              }}
            >
              <CheckCircleIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Reject">
            <IconButton
              size="small"
              color="error"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedRequest(row);
                setRejectNotes('');
                setRejectDialogOpen(true);
              }}
            >
              <CancelIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader title="Leave Management" subtitle="Manage leave requests and balances" />

      {/* Leave Balance Cards */}
      <Box sx={{ mb: 3, overflowX: 'auto' }}>
        <Box sx={{ display: 'flex', gap: 2, minWidth: 'min-content', pb: 1 }}>
          {balancesLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <Card key={i} variant="outlined" sx={{ minWidth: 200, flexShrink: 0 }}>
                  <CardContent>
                    <Skeleton width={100} height={20} />
                    <Skeleton width="100%" height={10} sx={{ mt: 2, mb: 1 }} />
                    <Skeleton width={80} height={16} />
                  </CardContent>
                </Card>
              ))
            : groupedBalances.map(([typeId, data], idx) => {
                const color = LEAVE_TYPE_COLORS[idx % LEAVE_TYPE_COLORS.length] ?? '#9e9e9e';
                const usagePercent = data.totalDays > 0 ? (data.usedDays / data.totalDays) * 100 : 0;
                return (
                  <Card key={typeId} variant="outlined" sx={{ minWidth: 200, flexShrink: 0 }}>
                    <CardContent>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                        <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />
                        <Typography variant="subtitle2" noWrap>{data.typeName}</Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={Math.min(usagePercent, 100)}
                        sx={{
                          height: 8,
                          borderRadius: 4,
                          bgcolor: 'action.hover',
                          '& .MuiLinearProgress-bar': { bgcolor: color, borderRadius: 4 },
                        }}
                      />
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
                        <Typography variant="caption" color="text.secondary">
                          {data.usedDays} / {data.totalDays} used
                        </Typography>
                        <Typography variant="caption" fontWeight={600}>
                          {data.remainingDays} left
                        </Typography>
                      </Box>
                    </CardContent>
                  </Card>
                );
              })}
        </Box>
      </Box>

      {/* Tabs */}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        <Tab label="Leave Requests" />
        <Tab
          label={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              Approval Queue
              {pendingTotal > 0 && (
                <Chip label={pendingTotal} size="small" color="warning" sx={{ height: 20, fontSize: '0.7rem' }} />
              )}
            </Box>
          }
        />
      </Tabs>

      {/* ===== LEAVE REQUESTS TAB ===== */}
      {tab === 0 && (
        <>
          <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
            <Button variant="contained" startIcon={<AddIcon />} onClick={openRequestDialog}>
              New Request
            </Button>
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Status</InputLabel>
              <Select
                value={reqStatus}
                onChange={(e) => { setReqStatus(e.target.value); setReqPage(0); }}
                label="Status"
              >
                <MenuItem value="">All</MenuItem>
                {LEAVE_STATUSES.map((s) => (
                  <MenuItem key={s} value={s}>
                    {s.replace(/_/g, ' ')}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Employee</InputLabel>
              <Select
                value={reqEmployee}
                onChange={(e) => { setReqEmployee(e.target.value); setReqPage(0); }}
                label="Employee"
              >
                <MenuItem value="">All</MenuItem>
                {employees.map((emp) => (
                  <MenuItem key={emp.id} value={emp.id}>
                    {emp.firstName} {emp.lastName}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          <DataTable<LeaveRequest>
            columns={requestColumns}
            data={requests}
            loading={reqLoading}
            page={reqPage}
            pageSize={reqPageSize}
            total={reqTotal}
            onPageChange={setReqPage}
            onPageSizeChange={setReqPageSize}
            onSort={handleSort}
            sortBy={sortBy}
            sortOrder={sortOrder}
            emptyMessage="No leave requests found"
          />
        </>
      )}

      {/* ===== APPROVAL QUEUE TAB ===== */}
      {tab === 1 && (
        <DataTable<LeaveRequest>
          columns={approvalColumns}
          data={pendingRequests}
          loading={pendingLoading}
          page={approvalPage}
          pageSize={approvalPageSize}
          total={pendingTotal}
          onPageChange={setApprovalPage}
          onPageSizeChange={setApprovalPageSize}
          emptyMessage="No pending leave requests"
        />
      )}

      {/* Leave Request Form Dialog */}
      <Dialog open={requestDialogOpen} onClose={() => setRequestDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>New Leave Request</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: '16px !important' }}>
          <FormControl fullWidth required>
            <InputLabel>Employee</InputLabel>
            <Select
              value={form.employeeId}
              onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value }))}
              label="Employee"
            >
              {employees.map((emp) => (
                <MenuItem key={emp.id} value={emp.id}>
                  {emp.firstName} {emp.lastName}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth required>
            <InputLabel>Leave Type</InputLabel>
            <Select
              value={form.leaveTypeId}
              onChange={(e) => setForm((f) => ({ ...f, leaveTypeId: e.target.value }))}
              label="Leave Type"
            >
              {leaveTypes.filter((t) => t.isActive).map((t) => (
                <MenuItem key={t.id} value={t.id}>
                  {t.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {selectedBalance && (
            <Alert severity="info" variant="outlined">
              Available balance: <strong>{selectedBalance.remainingDays}</strong> days
              (used {selectedBalance.usedDays} of {selectedBalance.totalDays + selectedBalance.carriedForwardDays})
            </Alert>
          )}

          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              label="Start Date"
              type="date"
              value={form.startDate}
              onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
              required
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              label="End Date"
              type="date"
              value={form.endDate}
              onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
              required
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Box>

          {calculatedDays > 0 && (
            <Typography variant="body2" color="primary" fontWeight={600}>
              Total: {calculatedDays} day{calculatedDays !== 1 ? 's' : ''}
            </Typography>
          )}

          <TextField
            label="Reason"
            value={form.reason}
            onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            multiline
            rows={3}
            fullWidth
            placeholder="Provide a reason for the leave request..."
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setRequestDialogOpen(false)} color="inherit">Cancel</Button>
          <Button
            onClick={handleCreateRequest}
            variant="contained"
            disabled={
              !form.employeeId ||
              !form.leaveTypeId ||
              !form.startDate ||
              !form.endDate ||
              calculatedDays <= 0 ||
              createRequest.isPending
            }
          >
            {createRequest.isPending ? 'Submitting...' : 'Submit Request'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Approve Confirmation */}
      <ConfirmDialog
        open={approveDialogOpen}
        title="Approve Leave Request"
        message={
          selectedRequest
            ? `Approve ${selectedRequest.totalDays}-day leave for ${selectedRequest.employee?.firstName ?? ''} ${selectedRequest.employee?.lastName ?? ''}?`
            : ''
        }
        confirmLabel="Approve"
        severity="info"
        onConfirm={handleApprove}
        onCancel={() => { setApproveDialogOpen(false); setSelectedRequest(null); }}
      />

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onClose={() => { setRejectDialogOpen(false); setSelectedRequest(null); }} maxWidth="xs" fullWidth>
        <DialogTitle>Reject Leave Request</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {selectedRequest
              ? `Reject ${selectedRequest.totalDays}-day leave for ${selectedRequest.employee?.firstName ?? ''} ${selectedRequest.employee?.lastName ?? ''}?`
              : ''}
          </Typography>
          <TextField
            label="Rejection Reason (optional)"
            value={rejectNotes}
            onChange={(e) => setRejectNotes(e.target.value)}
            multiline
            rows={3}
            fullWidth
            placeholder="Provide a reason..."
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => { setRejectDialogOpen(false); setSelectedRequest(null); }} color="inherit">
            Cancel
          </Button>
          <Button
            onClick={handleReject}
            variant="contained"
            color="error"
            disabled={rejectRequest.isPending}
          >
            {rejectRequest.isPending ? 'Rejecting...' : 'Reject'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Cancel Confirmation */}
      <ConfirmDialog
        open={cancelDialogOpen}
        title="Cancel Leave Request"
        message="Are you sure you want to cancel this leave request?"
        confirmLabel="Cancel Request"
        severity="error"
        onConfirm={handleCancel}
        onCancel={() => { setCancelDialogOpen(false); setSelectedRequest(null); }}
      />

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

export default LeavesPage;
