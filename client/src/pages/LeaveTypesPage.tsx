import React, { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Typography from '@mui/material/Typography';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import PageHeader from '../components/common/PageHeader';
import DataTable, { type DataTableColumn } from '../components/common/DataTable';
import ConfirmDialog from '../components/common/ConfirmDialog';
import {
  useLeaveTypes,
  useCreateLeaveType,
  useUpdateLeaveType,
  useDeleteLeaveType,
} from '../hooks/useLeaves';
import type { LeaveType, CreateLeaveTypeInput, UpdateLeaveTypeInput } from '../types';

const COLOR_SWATCHES = [
  '#2196f3', '#4caf50', '#ff9800', '#e91e63', '#9c27b0',
  '#00bcd4', '#ff5722', '#607d8b', '#795548', '#3f51b5',
  '#009688', '#f44336', '#8bc34a', '#ffc107', '#673ab7',
  '#03a9f4',
];

interface FormState {
  name: string;
  code: string;
  description: string;
  defaultDays: string;
  isPaid: boolean;
  isCarryForward: boolean;
  maxCarryForwardDays: string;
  color: string;
}

const emptyForm: FormState = {
  name: '',
  code: '',
  description: '',
  defaultDays: '0',
  isPaid: true,
  isCarryForward: false,
  maxCarryForwardDays: '',
  color: '#2196f3',
};

const LeaveTypesPage: React.FC = () => {
  // --- State ---
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LeaveType | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingType, setDeletingType] = useState<LeaveType | null>(null);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  // --- Queries ---
  const { data: typesData, isLoading } = useLeaveTypes();
  const createType = useCreateLeaveType();
  const updateType = useUpdateLeaveType();
  const deleteType = useDeleteLeaveType();

  const leaveTypes = typesData?.data ?? [];

  const showSnackbar = (message: string, severity: 'success' | 'error' = 'success') => {
    setSnackbar({ open: true, message, severity });
  };

  // --- Handlers ---
  const openCreateDialog = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEditDialog = (lt: LeaveType) => {
    setEditing(lt);
    setForm({
      name: lt.name,
      code: lt.code,
      description: lt.description ?? '',
      defaultDays: String(lt.defaultDays),
      isPaid: lt.isPaid,
      isCarryForward: lt.isCarryForward,
      maxCarryForwardDays: lt.maxCarryForwardDays != null ? String(lt.maxCarryForwardDays) : '',
      color: '#2196f3', // color is not stored on backend, just UI convenience
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditing(null);
    setForm(emptyForm);
  };

  const handleSubmit = async () => {
    try {
      if (editing) {
        const data: UpdateLeaveTypeInput = {
          name: form.name,
          code: form.code,
          description: form.description || undefined,
          defaultDays: Number(form.defaultDays),
          isPaid: form.isPaid,
          isCarryForward: form.isCarryForward,
          maxCarryForwardDays: form.maxCarryForwardDays ? Number(form.maxCarryForwardDays) : undefined,
        };
        await updateType.mutateAsync({ id: editing.id, data });
        showSnackbar('Leave type updated');
      } else {
        const data: CreateLeaveTypeInput = {
          name: form.name,
          code: form.code,
          description: form.description || undefined,
          defaultDays: Number(form.defaultDays),
          isPaid: form.isPaid,
          isCarryForward: form.isCarryForward,
          maxCarryForwardDays: form.maxCarryForwardDays ? Number(form.maxCarryForwardDays) : undefined,
        };
        await createType.mutateAsync(data);
        showSnackbar('Leave type created');
      }
      closeDialog();
    } catch {
      showSnackbar('Operation failed', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deletingType) return;
    try {
      await deleteType.mutateAsync(deletingType.id);
      showSnackbar('Leave type deleted');
    } catch {
      showSnackbar('Failed to delete leave type', 'error');
    } finally {
      setDeleteDialogOpen(false);
      setDeletingType(null);
    }
  };

  const handleToggleActive = async (lt: LeaveType) => {
    try {
      await updateType.mutateAsync({ id: lt.id, data: { isActive: !lt.isActive } });
      showSnackbar(lt.isActive ? 'Leave type deactivated' : 'Leave type activated');
    } catch {
      showSnackbar('Failed to update status', 'error');
    }
  };

  // --- Table Columns ---
  const columns: DataTableColumn<LeaveType>[] = [
    {
      id: 'name',
      label: 'Name',
      sortable: true,
      render: (row, idx) => {
        const color = COLOR_SWATCHES[idx % COLOR_SWATCHES.length] ?? '#9e9e9e';
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />
            <Typography fontWeight={600}>{row.name}</Typography>
          </Box>
        );
      },
    },
    {
      id: 'code',
      label: 'Code',
      render: (row) => (
        <Typography variant="body2" fontFamily="monospace">{row.code}</Typography>
      ),
    },
    {
      id: 'defaultDays',
      label: 'Default Days',
      render: (row) => row.defaultDays,
    },
    {
      id: 'isPaid',
      label: 'Paid',
      render: (row) => (
        <Chip
          label={row.isPaid ? 'Paid' : 'Unpaid'}
          color={row.isPaid ? 'success' : 'default'}
          size="small"
          sx={{ fontWeight: 600 }}
        />
      ),
    },
    {
      id: 'color',
      label: 'Color',
      render: (_row, idx) => {
        const color = COLOR_SWATCHES[idx % COLOR_SWATCHES.length] ?? '#9e9e9e';
        return (
          <Box
            sx={{
              width: 28,
              height: 28,
              borderRadius: 1,
              bgcolor: color,
              border: 1,
              borderColor: 'divider',
            }}
          />
        );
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
          variant="outlined"
          onClick={(e) => { e.stopPropagation(); handleToggleActive(row); }}
          sx={{ cursor: 'pointer', fontWeight: 600 }}
        />
      ),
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
          <Tooltip title="Delete">
            <IconButton
              size="small"
              color="error"
              onClick={(e) => {
                e.stopPropagation();
                setDeletingType(row);
                setDeleteDialogOpen(true);
              }}
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ),
    },
  ];

  const isSubmitting = createType.isPending || updateType.isPending;

  return (
    <Box>
      <PageHeader
        title="Leave Types"
        subtitle="Configure leave type policies"
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateDialog}>
            Add Leave Type
          </Button>
        }
      />

      <DataTable<LeaveType>
        columns={columns}
        data={leaveTypes}
        loading={isLoading}
        page={page}
        pageSize={pageSize}
        total={leaveTypes.length}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        emptyMessage="No leave types configured"
      />

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onClose={closeDialog} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Edit Leave Type' : 'Create Leave Type'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: '16px !important' }}>
          <TextField
            label="Name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            required
            fullWidth
            placeholder="e.g., Annual Leave"
          />
          <TextField
            label="Code"
            value={form.code}
            onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
            required
            fullWidth
            placeholder="e.g., ANNUAL"
            helperText="Unique identifier code"
          />
          <TextField
            label="Description"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            multiline
            rows={2}
            fullWidth
          />
          <TextField
            label="Default Days per Year"
            type="number"
            value={form.defaultDays}
            onChange={(e) => setForm((f) => ({ ...f, defaultDays: e.target.value }))}
            required
            fullWidth
            slotProps={{ htmlInput: { min: 0 } }}
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={form.isPaid}
                onChange={(e) => setForm((f) => ({ ...f, isPaid: e.target.checked }))}
              />
            }
            label="Paid Leave"
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={form.isCarryForward}
                onChange={(e) => setForm((f) => ({ ...f, isCarryForward: e.target.checked }))}
              />
            }
            label="Allow Carry Forward"
          />
          {form.isCarryForward && (
            <TextField
              label="Max Carry Forward Days"
              type="number"
              value={form.maxCarryForwardDays}
              onChange={(e) => setForm((f) => ({ ...f, maxCarryForwardDays: e.target.value }))}
              fullWidth
              slotProps={{ htmlInput: { min: 0 } }}
            />
          )}

          {/* Color Picker (swatches) */}
          <Box>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Color
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {COLOR_SWATCHES.map((color) => (
                <Box
                  key={color}
                  onClick={() => setForm((f) => ({ ...f, color }))}
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: 1,
                    bgcolor: color,
                    cursor: 'pointer',
                    border: 3,
                    borderColor: form.color === color ? 'text.primary' : 'transparent',
                    transition: 'border-color 0.2s',
                    '&:hover': { opacity: 0.8 },
                  }}
                />
              ))}
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={closeDialog} color="inherit">Cancel</Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={!form.name || !form.code || isSubmitting}
          >
            {isSubmitting ? 'Saving...' : editing ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete Leave Type"
        message={`Are you sure you want to delete "${deletingType?.name ?? ''}"? This cannot be undone.`}
        confirmLabel="Delete"
        severity="error"
        onConfirm={handleDelete}
        onCancel={() => { setDeleteDialogOpen(false); setDeletingType(null); }}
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

export default LeaveTypesPage;
