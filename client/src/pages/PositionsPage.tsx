import React, { useState, useCallback } from 'react';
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
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import ToggleButton from '@mui/material/ToggleButton';
import Slider from '@mui/material/Slider';
import Typography from '@mui/material/Typography';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PageHeader from '../components/common/PageHeader';
import DataTable, { type DataTableColumn } from '../components/common/DataTable';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { usePositions, useCreatePosition, useUpdatePosition } from '../hooks/usePositions';
import { useDepartments } from '../hooks/useDepartments';
import { formatCurrency } from '../utils/format';
import { DEFAULT_PAGE_SIZE } from '../utils/constants';
import type { Position, CreatePositionInput, UpdatePositionInput } from '../types';

type ActiveFilter = 'all' | 'active' | 'inactive';

interface FormState {
  title: string;
  code: string;
  description: string;
  departmentId: string;
  level: number;
  minSalary: string;
  maxSalary: string;
}

const emptyForm: FormState = {
  title: '',
  code: '',
  description: '',
  departmentId: '',
  level: 1,
  minSalary: '',
  maxSalary: '',
};

const PositionsPage: React.FC = () => {
  // --- State ---
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [sortBy, setSortBy] = useState<string>('title');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [departmentFilter, setDepartmentFilter] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPosition, setEditingPosition] = useState<Position | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deactivatingPosition, setDeactivatingPosition] = useState<Position | null>(null);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  // --- Queries ---
  const { data: positionsData, isLoading } = usePositions({
    page: page + 1,
    pageSize,
    sortBy,
    sortOrder,
    departmentId: departmentFilter || undefined,
  });
  const { data: departmentsData } = useDepartments({ pageSize: 200 });
  const createPosition = useCreatePosition();
  const updatePosition = useUpdatePosition();

  const departments = departmentsData?.data ?? [];
  const allPositions = positionsData?.data ?? [];
  const positions = activeFilter === 'all'
    ? allPositions
    : allPositions.filter((p) => (activeFilter === 'active' ? p.isActive : !p.isActive));
  const total = positionsData?.meta?.total ?? positions.length;

  // --- Handlers ---
  const handleSort = useCallback((columnId: string) => {
    setSortOrder((prev) => (sortBy === columnId && prev === 'asc' ? 'desc' : 'asc'));
    setSortBy(columnId);
  }, [sortBy]);

  const openCreateDialog = () => {
    setEditingPosition(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEditDialog = (position: Position) => {
    setEditingPosition(position);
    setForm({
      title: position.title,
      code: position.code,
      description: position.description ?? '',
      departmentId: position.departmentId,
      level: 1,
      minSalary: position.minSalary != null ? String(position.minSalary) : '',
      maxSalary: position.maxSalary != null ? String(position.maxSalary) : '',
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingPosition(null);
    setForm(emptyForm);
  };

  const showSnackbar = (message: string, severity: 'success' | 'error' = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  const handleSubmit = async () => {
    try {
      if (editingPosition) {
        const data: UpdatePositionInput = {
          title: form.title,
          code: form.code,
          description: form.description || undefined,
          departmentId: form.departmentId,
          minSalary: form.minSalary ? Number(form.minSalary) : undefined,
          maxSalary: form.maxSalary ? Number(form.maxSalary) : undefined,
        };
        await updatePosition.mutateAsync({ id: editingPosition.id, data });
        showSnackbar('Position updated successfully');
      } else {
        const data: CreatePositionInput = {
          title: form.title,
          code: form.code,
          description: form.description || undefined,
          departmentId: form.departmentId,
          minSalary: form.minSalary ? Number(form.minSalary) : undefined,
          maxSalary: form.maxSalary ? Number(form.maxSalary) : undefined,
        };
        await createPosition.mutateAsync(data);
        showSnackbar('Position created successfully');
      }
      closeDialog();
    } catch {
      showSnackbar('Operation failed. Please try again.', 'error');
    }
  };

  const handleDeactivateClick = (position: Position) => {
    setDeactivatingPosition(position);
    setConfirmOpen(true);
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivatingPosition) return;
    try {
      await updatePosition.mutateAsync({
        id: deactivatingPosition.id,
        data: { isActive: !deactivatingPosition.isActive },
      });
      showSnackbar(
        deactivatingPosition.isActive ? 'Position deactivated' : 'Position reactivated',
      );
    } catch {
      showSnackbar('Failed to update position status', 'error');
    } finally {
      setConfirmOpen(false);
      setDeactivatingPosition(null);
    }
  };

  // --- Table Columns ---
  const columns: DataTableColumn<Position>[] = [
    { id: 'title', label: 'Title', sortable: true, render: (row) => <Typography fontWeight={600}>{row.title}</Typography> },
    {
      id: 'department',
      label: 'Department',
      sortable: true,
      render: (row) => row.department?.name ?? '-',
    },
    {
      id: 'level',
      label: 'Level',
      render: () => '-',
    },
    {
      id: 'salary',
      label: 'Salary Range',
      render: (row) => {
        if (row.minSalary == null && row.maxSalary == null) return '-';
        const min = row.minSalary != null ? formatCurrency(row.minSalary) : '...';
        const max = row.maxSalary != null ? formatCurrency(row.maxSalary) : '...';
        return `${min} - ${max}`;
      },
    },
    {
      id: 'isActive',
      label: 'Status',
      render: (row) => (
        <Chip
          label={row.isActive ? 'Active' : 'Inactive'}
          color={row.isActive ? 'success' : 'default'}
          size="small"
          sx={{ fontWeight: 600 }}
        />
      ),
    },
    {
      id: 'employeeCount',
      label: 'Employees',
      render: (row) => row.employees?.length ?? 0,
    },
    {
      id: 'actions',
      label: 'Actions',
      render: (row) => (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Tooltip title="Edit">
            <IconButton size="small" onClick={(e) => { e.stopPropagation(); openEditDialog(row); }}>
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title={row.isActive ? 'Deactivate' : 'Reactivate'}>
            <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleDeactivateClick(row); }}>
              {row.isActive ? <BlockIcon fontSize="small" color="error" /> : <CheckCircleIcon fontSize="small" color="success" />}
            </IconButton>
          </Tooltip>
        </Box>
      ),
    },
  ];

  const isSubmitting = createPosition.isPending || updatePosition.isPending;

  return (
    <Box>
      <PageHeader
        title="Positions"
        subtitle="Manage organizational positions and roles"
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateDialog}>
            Add Position
          </Button>
        }
      />

      {/* Filters */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Department</InputLabel>
          <Select
            value={departmentFilter}
            onChange={(e) => { setDepartmentFilter(e.target.value); setPage(0); }}
            label="Department"
          >
            <MenuItem value="">All Departments</MenuItem>
            {departments.map((d) => (
              <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
            ))}
          </Select>
        </FormControl>

        <ToggleButtonGroup
          value={activeFilter}
          exclusive
          onChange={(_, val) => { if (val !== null) setActiveFilter(val as ActiveFilter); }}
          size="small"
        >
          <ToggleButton value="all">All</ToggleButton>
          <ToggleButton value="active">Active</ToggleButton>
          <ToggleButton value="inactive">Inactive</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {/* Data Table */}
      <DataTable<Position>
        columns={columns}
        data={positions}
        loading={isLoading}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        onSort={handleSort}
        sortBy={sortBy}
        sortOrder={sortOrder}
        emptyMessage="No positions found"
      />

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onClose={closeDialog} maxWidth="sm" fullWidth>
        <DialogTitle>{editingPosition ? 'Edit Position' : 'Create Position'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: '16px !important' }}>
          <TextField
            label="Title"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            required
            fullWidth
          />
          <TextField
            label="Code"
            value={form.code}
            onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
            required
            fullWidth
            helperText="Unique position code (e.g., SWE-SR)"
          />
          <FormControl fullWidth required>
            <InputLabel>Department</InputLabel>
            <Select
              value={form.departmentId}
              onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}
              label="Department"
            >
              {departments.map((d) => (
                <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            label="Description"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            multiline
            rows={3}
            fullWidth
          />
          <Box>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Level (1-10)
            </Typography>
            <Slider
              value={form.level}
              onChange={(_, val) => setForm((f) => ({ ...f, level: val as number }))}
              min={1}
              max={10}
              step={1}
              marks
              valueLabelDisplay="auto"
            />
          </Box>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              label="Min Salary"
              value={form.minSalary}
              onChange={(e) => setForm((f) => ({ ...f, minSalary: e.target.value }))}
              type="number"
              fullWidth
              slotProps={{ htmlInput: { min: 0 } }}
            />
            <TextField
              label="Max Salary"
              value={form.maxSalary}
              onChange={(e) => setForm((f) => ({ ...f, maxSalary: e.target.value }))}
              type="number"
              fullWidth
              slotProps={{ htmlInput: { min: 0 } }}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={closeDialog} color="inherit">Cancel</Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={!form.title || !form.code || !form.departmentId || isSubmitting}
          >
            {isSubmitting ? 'Saving...' : editingPosition ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirm Deactivate */}
      <ConfirmDialog
        open={confirmOpen}
        title={deactivatingPosition?.isActive ? 'Deactivate Position' : 'Reactivate Position'}
        message={
          deactivatingPosition?.isActive
            ? `Are you sure you want to deactivate "${deactivatingPosition?.title ?? ''}"? Employees in this position will not be affected.`
            : `Are you sure you want to reactivate "${deactivatingPosition?.title ?? ''}"?`
        }
        confirmLabel={deactivatingPosition?.isActive ? 'Deactivate' : 'Reactivate'}
        severity={deactivatingPosition?.isActive ? 'warning' : 'info'}
        onConfirm={handleConfirmDeactivate}
        onCancel={() => { setConfirmOpen(false); setDeactivatingPosition(null); }}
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

export default PositionsPage;
