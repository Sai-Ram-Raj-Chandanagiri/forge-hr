import React, { useState, useMemo } from 'react';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid2';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import IconButton from '@mui/material/IconButton';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import Divider from '@mui/material/Divider';
import Avatar from '@mui/material/Avatar';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Skeleton from '@mui/material/Skeleton';
import Alert from '@mui/material/Alert';
import Collapse from '@mui/material/Collapse';
import AddIcon from '@mui/icons-material/Add';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import ViewListIcon from '@mui/icons-material/ViewList';
import EditIcon from '@mui/icons-material/Edit';
import BlockIcon from '@mui/icons-material/Block';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloseIcon from '@mui/icons-material/Close';
import PeopleIcon from '@mui/icons-material/People';
import { useSnackbar } from 'notistack';

import PageHeader from '../components/common/PageHeader';
import DataTable from '../components/common/DataTable';
import type { DataTableColumn } from '../components/common/DataTable';
import StatusChip from '../components/common/StatusChip';
import EmptyState from '../components/common/EmptyState';
import {
  useDepartments,
  useDepartmentTree,
  useDepartment,
  useCreateDepartment,
  useUpdateDepartment,
} from '../hooks/useDepartments';
import { useEmployees } from '../hooks/useEmployees';
import { formatDate, getInitials } from '../utils/format';
import { DEFAULT_PAGE_SIZE } from '../utils/constants';
import type { Department, CreateDepartmentInput, UpdateDepartmentInput } from '../types';

// ============================================================
// Tree Node Component
// ============================================================
interface TreeNodeProps {
  dept: Department;
  level: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

function TreeNode({ dept, level, selectedId, onSelect }: TreeNodeProps) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = dept.children && dept.children.length > 0;
  const isSelected = selectedId === dept.id;
  const employeeCount = dept.employees?.length ?? 0;

  return (
    <Box>
      <ListItemButton
        onClick={() => onSelect(dept.id)}
        selected={isSelected}
        sx={{ pl: 2 + level * 3, py: 0.75, borderRadius: 1, mb: 0.5 }}
      >
        <Box sx={{ mr: 1, display: 'flex', alignItems: 'center' }}>
          {hasChildren ? (
            <IconButton
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded(!expanded);
              }}
              sx={{ p: 0.25 }}
            >
              {expanded ? <ExpandMoreIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}
            </IconButton>
          ) : (
            <Box sx={{ width: 28 }} />
          )}
        </Box>
        <ListItemText
          primary={
            <Stack direction="row" alignItems="center" spacing={1}>
              <Typography variant="body2" fontWeight={isSelected ? 700 : 500}>
                {dept.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                ({dept.code})
              </Typography>
              {employeeCount > 0 && (
                <Chip label={employeeCount} size="small" color="primary" variant="outlined" sx={{ height: 20, fontSize: 11 }} />
              )}
              {!dept.isActive && <Chip label="Inactive" size="small" color="default" sx={{ height: 20, fontSize: 11 }} />}
            </Stack>
          }
        />
      </ListItemButton>
      {hasChildren && (
        <Collapse in={expanded}>
          {dept.children!.map((child) => (
            <TreeNode key={child.id} dept={child} level={level + 1} selectedId={selectedId} onSelect={onSelect} />
          ))}
        </Collapse>
      )}
    </Box>
  );
}

// ============================================================
// Department Form Dialog
// ============================================================
interface DeptFormDialogProps {
  open: boolean;
  onClose: () => void;
  editingDept: Department | null;
  departments: Department[];
}

function DeptFormDialog({ open, onClose, editingDept, departments }: DeptFormDialogProps) {
  const { enqueueSnackbar } = useSnackbar();
  const createMutation = useCreateDepartment();
  const updateMutation = useUpdateDepartment();
  const { data: employeesData } = useEmployees({ pageSize: 200, status: 'ACTIVE' });
  const employees = employeesData?.data ?? [];

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [parentId, setParentId] = useState('');
  const [managerId, setManagerId] = useState('');

  React.useEffect(() => {
    if (editingDept) {
      setName(editingDept.name);
      setCode(editingDept.code);
      setDescription(editingDept.description ?? '');
      setParentId(editingDept.parentId ?? '');
      setManagerId(editingDept.managerId ?? '');
    } else {
      setName('');
      setCode('');
      setDescription('');
      setParentId('');
      setManagerId('');
    }
  }, [editingDept, open]);

  const handleSubmit = () => {
    if (!name.trim() || !code.trim()) return;

    if (editingDept) {
      const data: UpdateDepartmentInput = {
        name: name.trim(),
        code: code.trim(),
        description: description.trim() || undefined,
        parentId: parentId || undefined,
        managerId: managerId || undefined,
      };
      updateMutation.mutate(
        { id: editingDept.id, data },
        {
          onSuccess: () => {
            enqueueSnackbar('Department updated.', { variant: 'success' });
            onClose();
          },
          onError: () => enqueueSnackbar('Failed to update department.', { variant: 'error' }),
        },
      );
    } else {
      const data: CreateDepartmentInput = {
        name: name.trim(),
        code: code.trim(),
        description: description.trim() || undefined,
        parentId: parentId || undefined,
        managerId: managerId || undefined,
      };
      createMutation.mutate(data, {
        onSuccess: () => {
          enqueueSnackbar('Department created.', { variant: 'success' });
          onClose();
        },
        onError: () => enqueueSnackbar('Failed to create department.', { variant: 'error' }),
      });
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{editingDept ? 'Edit Department' : 'Add Department'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Name"
            size="small"
            fullWidth
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <TextField
            label="Code"
            size="small"
            fullWidth
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <TextField
            label="Description"
            size="small"
            fullWidth
            multiline
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <FormControl fullWidth size="small">
            <InputLabel>Parent Department</InputLabel>
            <Select value={parentId} label="Parent Department" onChange={(e) => setParentId(e.target.value)}>
              <MenuItem value="">None (Top-level)</MenuItem>
              {departments
                .filter((d) => d.id !== editingDept?.id)
                .map((d) => (
                  <MenuItem key={d.id} value={d.id}>
                    {d.name}
                  </MenuItem>
                ))}
            </Select>
          </FormControl>
          <FormControl fullWidth size="small">
            <InputLabel>Department Head</InputLabel>
            <Select value={managerId} label="Department Head" onChange={(e) => setManagerId(e.target.value)}>
              <MenuItem value="">None</MenuItem>
              {employees.map((emp) => (
                <MenuItem key={emp.id} value={emp.id}>
                  {emp.firstName} {emp.lastName}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={handleSubmit} disabled={!name.trim() || !code.trim() || isPending}>
          {isPending ? 'Saving...' : editingDept ? 'Update' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ============================================================
// Main Component
// ============================================================
const DepartmentsPage: React.FC = () => {
  const { enqueueSnackbar } = useSnackbar();
  const [viewMode, setViewMode] = useState<'tree' | 'list'>('tree');
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);

  // List view state
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  // Data
  const { data: treeData, isLoading: treeLoading, error: treeError } = useDepartmentTree();
  const { data: listData, isLoading: listLoading } = useDepartments({ page: page + 1, pageSize });
  const { data: selectedDeptData } = useDepartment(selectedDeptId ?? '');

  const updateMutation = useUpdateDepartment();

  const tree = treeData?.data ?? [];
  const flatDepartments = listData?.data ?? [];
  const totalDepartments = listData?.meta?.total ?? 0;
  const selectedDept = selectedDeptData?.data;

  // Flatten tree for department select in dialog
  const allDeptsFlatFromTree = useMemo(() => {
    const result: Department[] = [];
    const traverse = (nodes: Department[]) => {
      for (const n of nodes) {
        result.push(n);
        if (n.children) traverse(n.children);
      }
    };
    traverse(tree);
    return result;
  }, [tree]);

  const handleEdit = (dept: Department) => {
    setEditingDept(dept);
    setDialogOpen(true);
  };

  const handleDeactivate = (dept: Department) => {
    updateMutation.mutate(
      { id: dept.id, data: { isActive: !dept.isActive } },
      {
        onSuccess: () =>
          enqueueSnackbar(`Department ${dept.isActive ? 'deactivated' : 'activated'}.`, { variant: 'info' }),
        onError: () => enqueueSnackbar('Failed to update department.', { variant: 'error' }),
      },
    );
  };

  // List view columns
  const columns: DataTableColumn<Department>[] = [
    {
      id: 'name',
      label: 'Name',
      sortable: true,
      render: (row) => (
        <Typography
          variant="body2"
          fontWeight={600}
          sx={{ cursor: 'pointer' }}
          color="primary"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedDeptId(row.id);
          }}
        >
          {row.name}
        </Typography>
      ),
    },
    { id: 'code', label: 'Code', render: (row) => row.code },
    { id: 'parent', label: 'Parent', render: (row) => row.parent?.name ?? '-' },
    {
      id: 'employees',
      label: 'Employees',
      render: (row) => (
        <Chip
          icon={<PeopleIcon sx={{ fontSize: 14 }} />}
          label={row.employees?.length ?? 0}
          size="small"
          variant="outlined"
        />
      ),
    },
    {
      id: 'isActive',
      label: 'Status',
      render: (row) => <StatusChip status={row.isActive ? 'ACTIVE' : 'INACTIVE'} />,
    },
    {
      id: 'createdAt',
      label: 'Created',
      render: (row) => formatDate(row.createdAt),
    },
  ];

  if (treeError) {
    return (
      <Box>
        <PageHeader title="Departments" />
        <Alert severity="error">Failed to load departments.</Alert>
      </Box>
    );
  }

  return (
    <Box>
      <PageHeader
        title="Departments"
        action={
          <Stack direction="row" spacing={1} alignItems="center">
            <ToggleButtonGroup
              value={viewMode}
              exclusive
              onChange={(_, v) => {
                if (v) setViewMode(v);
              }}
              size="small"
            >
              <ToggleButton value="tree">
                <AccountTreeIcon fontSize="small" />
              </ToggleButton>
              <ToggleButton value="list">
                <ViewListIcon fontSize="small" />
              </ToggleButton>
            </ToggleButtonGroup>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => {
                setEditingDept(null);
                setDialogOpen(true);
              }}
            >
              Add Department
            </Button>
          </Stack>
        }
      />

      {viewMode === 'tree' ? (
        // ---- Tree View ----
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: selectedDeptId ? 7 : 12 }}>
            <Card variant="outlined">
              <CardHeader title="Department Hierarchy" titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }} />
              <CardContent sx={{ pt: 0 }}>
                {treeLoading ? (
                  <Box>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} height={40} sx={{ mb: 0.5 }} />
                    ))}
                  </Box>
                ) : tree.length === 0 ? (
                  <EmptyState title="No departments" message="Create your first department to get started." />
                ) : (
                  <List disablePadding>
                    {tree.map((dept) => (
                      <TreeNode
                        key={dept.id}
                        dept={dept}
                        level={0}
                        selectedId={selectedDeptId}
                        onSelect={setSelectedDeptId}
                      />
                    ))}
                  </List>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Side Panel */}
          {selectedDeptId && selectedDept && (
            <Grid size={{ xs: 12, md: 5 }}>
              <Card variant="outlined">
                <CardHeader
                  title={selectedDept.name}
                  subheader={`Code: ${selectedDept.code}`}
                  titleTypographyProps={{ variant: 'h6', fontWeight: 600 }}
                  action={
                    <IconButton size="small" onClick={() => setSelectedDeptId(null)}>
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  }
                />
                <CardContent>
                  {selectedDept.description && (
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                      {selectedDept.description}
                    </Typography>
                  )}

                  <Stack spacing={1.5}>
                    <Box>
                      <Typography variant="caption" color="text.secondary" fontWeight={600}>
                        Status
                      </Typography>
                      <Box sx={{ mt: 0.5 }}>
                        <StatusChip status={selectedDept.isActive ? 'ACTIVE' : 'INACTIVE'} />
                      </Box>
                    </Box>

                    {selectedDept.manager && (
                      <Box>
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>
                          Department Head
                        </Typography>
                        <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 0.5 }}>
                          <Avatar sx={{ width: 28, height: 28, fontSize: 12, bgcolor: 'primary.main' }}>
                            {getInitials(selectedDept.manager.firstName, selectedDept.manager.lastName)}
                          </Avatar>
                          <Typography variant="body2">
                            {selectedDept.manager.firstName} {selectedDept.manager.lastName}
                          </Typography>
                        </Stack>
                      </Box>
                    )}

                    {selectedDept.children && selectedDept.children.length > 0 && (
                      <Box>
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>
                          Sub-departments ({selectedDept.children.length})
                        </Typography>
                        <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }} flexWrap="wrap" useFlexGap>
                          {selectedDept.children.map((c) => (
                            <Chip
                              key={c.id}
                              label={c.name}
                              size="small"
                              variant="outlined"
                              onClick={() => setSelectedDeptId(c.id)}
                              sx={{ cursor: 'pointer' }}
                            />
                          ))}
                        </Stack>
                      </Box>
                    )}

                    {selectedDept.employees && selectedDept.employees.length > 0 && (
                      <Box>
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>
                          Employees ({selectedDept.employees.length})
                        </Typography>
                        <List dense disablePadding sx={{ mt: 0.5 }}>
                          {selectedDept.employees.slice(0, 8).map((emp) => (
                            <ListItem key={emp.id} disablePadding sx={{ py: 0.25 }}>
                              <ListItemText
                                primary={`${emp.firstName} ${emp.lastName}`}
                                secondary={emp.position?.title}
                                primaryTypographyProps={{ variant: 'body2', fontWeight: 500 }}
                                secondaryTypographyProps={{ variant: 'caption' }}
                              />
                            </ListItem>
                          ))}
                          {selectedDept.employees.length > 8 && (
                            <Typography variant="caption" color="text.secondary">
                              ...and {selectedDept.employees.length - 8} more
                            </Typography>
                          )}
                        </List>
                      </Box>
                    )}
                  </Stack>

                  <Divider sx={{ my: 2 }} />
                  <Stack direction="row" spacing={1}>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<EditIcon />}
                      onClick={() => handleEdit(selectedDept)}
                    >
                      Edit
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color={selectedDept.isActive ? 'error' : 'success'}
                      startIcon={<BlockIcon />}
                      onClick={() => handleDeactivate(selectedDept)}
                      disabled={updateMutation.isPending}
                    >
                      {selectedDept.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          )}
        </Grid>
      ) : (
        // ---- List View ----
        <DataTable<Department>
          columns={columns}
          data={flatDepartments}
          loading={listLoading}
          page={page}
          pageSize={pageSize}
          total={totalDepartments}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          onRowClick={(row) => setSelectedDeptId(row.id)}
          emptyMessage="No departments found"
        />
      )}

      {/* Create/Edit Dialog */}
      <DeptFormDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditingDept(null);
        }}
        editingDept={editingDept}
        departments={allDeptsFlatFromTree.length > 0 ? allDeptsFlatFromTree : flatDepartments}
      />
    </Box>
  );
};

export default DepartmentsPage;
