import React, { useState, useMemo, useCallback } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Typography from '@mui/material/Typography';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import ListItemAvatar from '@mui/material/ListItemAvatar';
import Avatar from '@mui/material/Avatar';
import Divider from '@mui/material/Divider';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Skeleton from '@mui/material/Skeleton';
import AddIcon from '@mui/icons-material/Add';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import listPlugin from '@fullcalendar/list';
import type { EventClickArg, DatesSetArg } from '@fullcalendar/core';
import type { DateClickArg } from '@fullcalendar/interaction';
import PageHeader from '../components/common/PageHeader';
import StatusChip from '../components/common/StatusChip';
import { useShiftCalendar, useShift, useCreateShift, useUpdateShift, useAssignShift } from '../hooks/useShifts';
import { useDepartments } from '../hooks/useDepartments';
import { useEmployees } from '../hooks/useEmployees';
import { formatDate, formatTime, getInitials } from '../utils/format';
import type { Shift, CreateShiftInput, Employee } from '../types';

// Color map by shift status
const STATUS_COLORS: Record<string, string> = {
  SCHEDULED: '#2196f3',
  IN_PROGRESS: '#ff9800',
  COMPLETED: '#4caf50',
  CANCELLED: '#9e9e9e',
};

const ShiftsPage: React.FC = () => {
  // --- State ---
  const [departmentFilter, setDepartmentFilter] = useState<string>('');
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>({
    start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]!,
    end: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0]!,
  });
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedShiftId, setSelectedShiftId] = useState<string>('');
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  const [form, setForm] = useState<{
    name: string;
    description: string;
    date: string;
    startTime: string;
    endTime: string;
    departmentId: string;
    maxCapacity: string;
    breakDurationMinutes: string;
  }>({
    name: '',
    description: '',
    date: '',
    startTime: '09:00',
    endTime: '17:00',
    departmentId: '',
    maxCapacity: '10',
    breakDurationMinutes: '30',
  });

  // --- Queries ---
  const { data: calendarData, isLoading: calendarLoading } = useShiftCalendar({
    startDate: dateRange.start,
    endDate: dateRange.end,
    departmentId: departmentFilter || undefined,
  });
  const { data: shiftDetailData, isLoading: shiftDetailLoading } = useShift(selectedShiftId);
  const { data: departmentsData } = useDepartments({ pageSize: 200 });
  const { data: employeesData } = useEmployees({ pageSize: 500 });
  const createShift = useCreateShift();
  const updateShift = useUpdateShift();
  const assignShift = useAssignShift();

  const departments = departmentsData?.data ?? [];
  const employees = employeesData?.data ?? [];
  const calendarShifts = calendarData?.data ?? [];
  const shiftDetail = shiftDetailData?.data;

  const showSnackbar = (message: string, severity: 'success' | 'error' = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  // --- Calendar Events ---
  const calendarEvents = useMemo(() => {
    return calendarShifts.map((shift) => {
      const dateStr = shift.date.split('T')[0]!;
      return {
        id: shift.id,
        title: shift.name,
        start: `${dateStr}T${shift.startTime}`,
        end: `${dateStr}T${shift.endTime}`,
        backgroundColor: (STATUS_COLORS[shift.status] || STATUS_COLORS['SCHEDULED'])!,
        borderColor: (STATUS_COLORS[shift.status] || STATUS_COLORS['SCHEDULED'])!,
        extendedProps: { shift },
      };
    });
  }, [calendarShifts]);

  // --- Calendar Handlers ---
  const handleDatesSet = useCallback((arg: DatesSetArg) => {
    const start = arg.start.toISOString().split('T')[0]!;
    const end = arg.end.toISOString().split('T')[0]!;
    setDateRange({ start, end });
  }, []);

  const handleEventClick = useCallback((arg: EventClickArg) => {
    setSelectedShiftId(arg.event.id);
    setDetailDialogOpen(true);
  }, []);

  const handleDateClick = useCallback((arg: DateClickArg) => {
    setEditingShift(null);
    setForm({
      name: '',
      description: '',
      date: arg.dateStr,
      startTime: '09:00',
      endTime: '17:00',
      departmentId: '',
      maxCapacity: '10',
      breakDurationMinutes: '30',
    });
    setCreateDialogOpen(true);
  }, []);

  // --- Create/Edit Handlers ---
  const openCreateDialog = () => {
    setEditingShift(null);
    setForm({
      name: '',
      description: '',
      date: new Date().toISOString().split('T')[0]!,
      startTime: '09:00',
      endTime: '17:00',
      departmentId: '',
      maxCapacity: '10',
      breakDurationMinutes: '30',
    });
    setCreateDialogOpen(true);
  };

  const openEditFromDetail = () => {
    if (!shiftDetail) return;
    const dateStr = shiftDetail.date.split('T')[0]!;
    setEditingShift(shiftDetail);
    setForm({
      name: shiftDetail.name,
      description: shiftDetail.description ?? '',
      date: dateStr,
      startTime: shiftDetail.startTime,
      endTime: shiftDetail.endTime,
      departmentId: shiftDetail.departmentId ?? '',
      maxCapacity: String(shiftDetail.maxCapacity),
      breakDurationMinutes: String(shiftDetail.breakDurationMinutes),
    });
    setDetailDialogOpen(false);
    setCreateDialogOpen(true);
  };

  const handleCreateSubmit = async () => {
    try {
      const data: CreateShiftInput = {
        name: form.name,
        description: form.description || undefined,
        date: form.date,
        startTime: form.startTime,
        endTime: form.endTime,
        departmentId: form.departmentId || undefined,
        maxCapacity: form.maxCapacity ? Number(form.maxCapacity) : undefined,
        breakDurationMinutes: form.breakDurationMinutes ? Number(form.breakDurationMinutes) : undefined,
      };

      if (editingShift) {
        await updateShift.mutateAsync({ id: editingShift.id, data });
        showSnackbar('Shift updated successfully');
      } else {
        await createShift.mutateAsync(data);
        showSnackbar('Shift created successfully');
      }
      setCreateDialogOpen(false);
    } catch {
      showSnackbar('Failed to save shift', 'error');
    }
  };

  // --- Assign Handlers ---
  const openAssignDialog = () => {
    setSelectedEmployeeIds([]);
    setAssignDialogOpen(true);
  };

  const handleAssign = async () => {
    if (!selectedShiftId || selectedEmployeeIds.length === 0) return;
    try {
      await assignShift.mutateAsync({ shiftId: selectedShiftId, employeeIds: selectedEmployeeIds });
      showSnackbar('Employees assigned successfully');
      setAssignDialogOpen(false);
    } catch {
      showSnackbar('Failed to assign employees', 'error');
    }
  };

  // --- Status update ---
  const handleStatusChange = async (status: 'COMPLETED' | 'CANCELLED') => {
    if (!selectedShiftId) return;
    try {
      await updateShift.mutateAsync({ id: selectedShiftId, data: { status } });
      showSnackbar(`Shift marked as ${status.toLowerCase()}`);
      setDetailDialogOpen(false);
    } catch {
      showSnackbar('Failed to update shift status', 'error');
    }
  };

  const assignedEmployeeIds = new Set(
    (shiftDetail?.assignments ?? []).map((a) => a.employeeId),
  );
  const availableEmployees = employees.filter((e) => !assignedEmployeeIds.has(e.id));

  const isSubmitting = createShift.isPending || updateShift.isPending;

  return (
    <Box>
      <PageHeader
        title="Shift Schedule"
        subtitle="Manage employee shifts and scheduling"
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateDialog}>
            Create Shift
          </Button>
        }
      />

      {/* Filter */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3, alignItems: 'center' }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Department</InputLabel>
          <Select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            label="Department"
          >
            <MenuItem value="">All Departments</MenuItem>
            {departments.map((d) => (
              <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {/* Calendar */}
      <Box sx={{ bgcolor: 'background.paper', borderRadius: 1, p: 2, border: 1, borderColor: 'divider' }}>
        {calendarLoading ? (
          <Box sx={{ p: 4 }}>
            <Skeleton variant="rectangular" height={500} />
          </Box>
        ) : (
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, listPlugin]}
            initialView="dayGridMonth"
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
            }}
            events={calendarEvents}
            eventClick={handleEventClick}
            dateClick={handleDateClick}
            datesSet={handleDatesSet}
            height="auto"
            editable={false}
            selectable
            dayMaxEvents={3}
          />
        )}
      </Box>

      {/* Shift Detail Dialog */}
      <Dialog open={detailDialogOpen} onClose={() => setDetailDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Shift Details</DialogTitle>
        <DialogContent>
          {shiftDetailLoading ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
              <Skeleton height={30} />
              <Skeleton height={30} />
              <Skeleton height={30} />
              <Skeleton height={100} />
            </Box>
          ) : shiftDetail ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="h6">{shiftDetail.name}</Typography>
                <StatusChip status={shiftDetail.status} />
              </Box>
              {shiftDetail.description && (
                <Typography variant="body2" color="text.secondary">{shiftDetail.description}</Typography>
              )}
              <Box sx={{ display: 'flex', gap: 4 }}>
                <Box>
                  <Typography variant="caption" color="text.secondary">Date</Typography>
                  <Typography variant="body2">{formatDate(shiftDetail.date)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Time</Typography>
                  <Typography variant="body2">{formatTime(shiftDetail.startTime)} - {formatTime(shiftDetail.endTime)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Department</Typography>
                  <Typography variant="body2">{shiftDetail.department?.name ?? 'All'}</Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', gap: 4 }}>
                <Box>
                  <Typography variant="caption" color="text.secondary">Capacity</Typography>
                  <Typography variant="body2">
                    {shiftDetail.assignments?.length ?? 0} / {shiftDetail.maxCapacity}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">Break</Typography>
                  <Typography variant="body2">{shiftDetail.breakDurationMinutes} min</Typography>
                </Box>
              </Box>

              <Divider sx={{ my: 1 }} />

              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="subtitle2">
                  Assigned Employees ({shiftDetail.assignments?.length ?? 0})
                </Typography>
                <Button
                  size="small"
                  startIcon={<PersonAddIcon />}
                  onClick={openAssignDialog}
                  disabled={shiftDetail.status === 'CANCELLED' || shiftDetail.status === 'COMPLETED'}
                >
                  Assign
                </Button>
              </Box>

              {(shiftDetail.assignments?.length ?? 0) > 0 ? (
                <List dense disablePadding>
                  {(shiftDetail.assignments ?? []).map((assignment) => (
                    <ListItem key={assignment.id} disableGutters>
                      <ListItemAvatar>
                        <Avatar sx={{ width: 32, height: 32, fontSize: 14 }}>
                          {assignment.employee
                            ? getInitials(assignment.employee.firstName, assignment.employee.lastName)
                            : '?'}
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={
                          assignment.employee
                            ? `${assignment.employee.firstName} ${assignment.employee.lastName}`
                            : 'Unknown'
                        }
                        secondary={
                          <Chip label={assignment.status} size="small" sx={{ fontSize: '0.7rem', height: 20 }} />
                        }
                      />
                    </ListItem>
                  ))}
                </List>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
                  No employees assigned yet.
                </Typography>
              )}
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
            {shiftDetail && shiftDetail.status === 'SCHEDULED' && (
              <Button size="small" color="error" onClick={() => handleStatusChange('CANCELLED')}>
                Cancel Shift
              </Button>
            )}
            {shiftDetail && (shiftDetail.status === 'SCHEDULED' || shiftDetail.status === 'IN_PROGRESS') && (
              <Button size="small" color="success" onClick={() => handleStatusChange('COMPLETED')}>
                Mark Completed
              </Button>
            )}
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button onClick={() => setDetailDialogOpen(false)} color="inherit">Close</Button>
            {shiftDetail && shiftDetail.status !== 'CANCELLED' && shiftDetail.status !== 'COMPLETED' && (
              <Button variant="outlined" onClick={openEditFromDetail}>Edit</Button>
            )}
          </Box>
        </DialogActions>
      </Dialog>

      {/* Create/Edit Shift Dialog */}
      <Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingShift ? 'Edit Shift' : 'Create Shift'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: '16px !important' }}>
          <TextField
            label="Shift Name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            required
            fullWidth
          />
          <TextField
            label="Date"
            type="date"
            value={form.date}
            onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
            required
            fullWidth
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              label="Start Time"
              type="time"
              value={form.startTime}
              onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
              required
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              label="End Time"
              type="time"
              value={form.endTime}
              onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
              required
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Box>
          <FormControl fullWidth>
            <InputLabel>Department</InputLabel>
            <Select
              value={form.departmentId}
              onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}
              label="Department"
            >
              <MenuItem value="">All Departments</MenuItem>
              {departments.map((d) => (
                <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              label="Capacity"
              type="number"
              value={form.maxCapacity}
              onChange={(e) => setForm((f) => ({ ...f, maxCapacity: e.target.value }))}
              fullWidth
              slotProps={{ htmlInput: { min: 1 } }}
            />
            <TextField
              label="Break (min)"
              type="number"
              value={form.breakDurationMinutes}
              onChange={(e) => setForm((f) => ({ ...f, breakDurationMinutes: e.target.value }))}
              fullWidth
              slotProps={{ htmlInput: { min: 0 } }}
            />
          </Box>
          <TextField
            label="Description / Notes"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            multiline
            rows={3}
            fullWidth
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setCreateDialogOpen(false)} color="inherit">Cancel</Button>
          <Button
            onClick={handleCreateSubmit}
            variant="contained"
            disabled={!form.name || !form.date || !form.startTime || !form.endTime || isSubmitting}
          >
            {isSubmitting ? 'Saving...' : editingShift ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Assign Dialog */}
      <Dialog open={assignDialogOpen} onClose={() => setAssignDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Assign Employees</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Select employees to assign to this shift.
          </Typography>
          <Autocomplete
            multiple
            options={availableEmployees}
            getOptionLabel={(e: Employee) => `${e.firstName} ${e.lastName}`}
            value={employees.filter((e) => selectedEmployeeIds.includes(e.id))}
            onChange={(_, vals) => setSelectedEmployeeIds(vals.map((v) => v.id))}
            renderInput={(params) => <TextField {...params} label="Employees" placeholder="Search employees..." />}
            renderOption={(props, option) => (
              <li {...props} key={option.id}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Avatar sx={{ width: 28, height: 28, fontSize: 12 }}>
                    {getInitials(option.firstName, option.lastName)}
                  </Avatar>
                  <Box>
                    <Typography variant="body2">{option.firstName} {option.lastName}</Typography>
                    <Typography variant="caption" color="text.secondary">{option.department?.name}</Typography>
                  </Box>
                </Box>
              </li>
            )}
          />

          {(shiftDetail?.assignments?.length ?? 0) > 0 && (
            <Box sx={{ mt: 3 }}>
              <Typography variant="subtitle2" gutterBottom>
                Currently Assigned
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {(shiftDetail?.assignments ?? []).map((a) => (
                  <Chip
                    key={a.id}
                    label={
                      a.employee
                        ? `${a.employee.firstName} ${a.employee.lastName}`
                        : 'Unknown'
                    }
                    size="small"
                    variant="outlined"
                  />
                ))}
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setAssignDialogOpen(false)} color="inherit">Cancel</Button>
          <Button
            onClick={handleAssign}
            variant="contained"
            disabled={selectedEmployeeIds.length === 0 || assignShift.isPending}
          >
            {assignShift.isPending ? 'Assigning...' : `Assign (${selectedEmployeeIds.length})`}
          </Button>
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

export default ShiftsPage;
