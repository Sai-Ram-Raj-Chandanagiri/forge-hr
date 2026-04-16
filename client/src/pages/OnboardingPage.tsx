import React, { useState, useMemo } from 'react';
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardActionArea from '@mui/material/CardActionArea';
import Grid from '@mui/material/Grid2';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import LinearProgress from '@mui/material/LinearProgress';
import Collapse from '@mui/material/Collapse';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Alert from '@mui/material/Alert';
import Divider from '@mui/material/Divider';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import EditIcon from '@mui/icons-material/Edit';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import { useSnackbar } from 'notistack';

import PageHeader from '../components/common/PageHeader';
import DataTable, { type DataTableColumn } from '../components/common/DataTable';
import StatusChip from '../components/common/StatusChip';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { formatDate, getInitials } from '../utils/format';
import { DEFAULT_PAGE_SIZE } from '../utils/constants';
import {
  useOnboardingTemplates,
  useCreateOnboardingTemplate,
  useUpdateOnboardingTemplate,
  useDeleteOnboardingTemplate,
  useOnboardingProgress,
  useAssignOnboarding,
  useUpdateOnboardingTask,
} from '../hooks/useOnboarding';
import { useEmployees } from '../hooks/useEmployees';
import { useDepartments } from '../hooks/useDepartments';
import { usePositions } from '../hooks/usePositions';
import type {
  OnboardingTemplate,
  OnboardingProgress,
  OnboardingTask,
  TaskProgress,
  CreateOnboardingTemplateInput,
} from '../types';

// --- Tab Panel helper ---
interface TabPanelProps {
  children: React.ReactNode;
  value: number;
  index: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index }) => (
  <Box role="tabpanel" hidden={value !== index} sx={{ pt: 2 }}>
    {value === index && children}
  </Box>
);

// --- Task form item ---
interface TaskFormItem {
  title: string;
  description: string;
  order: number;
  dueInDays: number;
  assigneeRole: string;
}

const emptyTask = (): TaskFormItem => ({
  title: '',
  description: '',
  order: 0,
  dueInDays: 7,
  assigneeRole: '',
});

// =============================================================
// OnboardingPage
// =============================================================
const OnboardingPage: React.FC = () => {
  const { enqueueSnackbar } = useSnackbar();
  const [tab, setTab] = useState(0);

  // --- Active Onboarding state ---
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [assignEmployeeId, setAssignEmployeeId] = useState('');
  const [assignTemplateId, setAssignTemplateId] = useState('');

  // --- Templates state ---
  const [templatePage, setTemplatePage] = useState(0);
  const [templatePageSize, setTemplatePageSize] = useState(DEFAULT_PAGE_SIZE);
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<OnboardingTemplate | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<OnboardingTemplate | null>(null);

  // Template form
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formDepartmentId, setFormDepartmentId] = useState('');
  const [formTasks, setFormTasks] = useState<TaskFormItem[]>([emptyTask()]);

  // --- Data queries ---
  const progressQuery = useOnboardingProgress({ status: 'IN_PROGRESS' });
  const templatesQuery = useOnboardingTemplates({ page: templatePage + 1, pageSize: templatePageSize });
  const employeesQuery = useEmployees({ pageSize: 200 });
  const departmentsQuery = useDepartments({ pageSize: 200 });
  const positionsQuery = usePositions({ pageSize: 200 });

  // --- Mutations ---
  const assignMutation = useAssignOnboarding();
  const updateTaskMutation = useUpdateOnboardingTask();
  const createTemplateMutation = useCreateOnboardingTemplate();
  const updateTemplateMutation = useUpdateOnboardingTemplate();
  const deleteTemplateMutation = useDeleteOnboardingTemplate();

  // --- Derived data ---
  const progressItems: OnboardingProgress[] = progressQuery.data?.data ?? [];
  const templates: OnboardingTemplate[] = templatesQuery.data?.data ?? [];
  const totalTemplates = templatesQuery.data?.meta?.total ?? templates.length;
  const employees = employeesQuery.data?.data ?? [];
  const departments = departmentsQuery.data?.data ?? [];

  // --- Handlers: Assign ---
  const handleAssign = () => {
    if (!assignEmployeeId || !assignTemplateId) return;
    assignMutation.mutate(
      { employeeId: assignEmployeeId, templateId: assignTemplateId },
      {
        onSuccess: () => {
          enqueueSnackbar('Onboarding assigned successfully', { variant: 'success' });
          setAssignDialogOpen(false);
          setAssignEmployeeId('');
          setAssignTemplateId('');
        },
        onError: () => enqueueSnackbar('Failed to assign onboarding', { variant: 'error' }),
      },
    );
  };

  // --- Handlers: Task toggle ---
  const handleTaskToggle = (progressId: string, taskId: string, currentlyCompleted: boolean) => {
    updateTaskMutation.mutate(
      { progressId, taskId, data: { completed: !currentlyCompleted } },
      {
        onError: () => enqueueSnackbar('Failed to update task', { variant: 'error' }),
      },
    );
  };

  // --- Handlers: Template dialog ---
  const openCreateTemplate = () => {
    setEditingTemplate(null);
    setFormName('');
    setFormDescription('');
    setFormDepartmentId('');
    setFormTasks([emptyTask()]);
    setTemplateDialogOpen(true);
  };

  const openEditTemplate = (t: OnboardingTemplate) => {
    setEditingTemplate(t);
    setFormName(t.name);
    setFormDescription(t.description ?? '');
    setFormDepartmentId(t.departmentId ?? '');
    setFormTasks(
      t.tasks.map((task) => ({
        title: task.title,
        description: task.description ?? '',
        order: task.order,
        dueInDays: task.dueInDays,
        assigneeRole: task.assigneeRole ?? '',
      })),
    );
    setTemplateDialogOpen(true);
  };

  const handleSaveTemplate = () => {
    const tasks: Omit<OnboardingTask, 'id'>[] = formTasks.map((t, i) => ({
      title: t.title,
      description: t.description || null,
      order: i,
      dueInDays: t.dueInDays,
      assigneeRole: t.assigneeRole || null,
    }));

    const payload: CreateOnboardingTemplateInput = {
      name: formName,
      description: formDescription || undefined,
      departmentId: formDepartmentId || undefined,
      tasks,
    };

    if (editingTemplate) {
      updateTemplateMutation.mutate(
        { id: editingTemplate.id, data: payload },
        {
          onSuccess: () => {
            enqueueSnackbar('Template updated', { variant: 'success' });
            setTemplateDialogOpen(false);
          },
          onError: () => enqueueSnackbar('Failed to update template', { variant: 'error' }),
        },
      );
    } else {
      createTemplateMutation.mutate(payload, {
        onSuccess: () => {
          enqueueSnackbar('Template created', { variant: 'success' });
          setTemplateDialogOpen(false);
        },
        onError: () => enqueueSnackbar('Failed to create template', { variant: 'error' }),
      });
    }
  };

  // --- Handlers: Deactivate ---
  const handleDeactivate = () => {
    if (!deactivateTarget) return;
    updateTemplateMutation.mutate(
      { id: deactivateTarget.id, data: { isActive: false } },
      {
        onSuccess: () => {
          enqueueSnackbar('Template deactivated', { variant: 'success' });
          setDeactivateTarget(null);
        },
        onError: () => enqueueSnackbar('Failed to deactivate template', { variant: 'error' }),
      },
    );
  };

  // --- Task list helpers ---
  const addTask = () => setFormTasks((prev) => [...prev, emptyTask()]);
  const removeTask = (idx: number) => setFormTasks((prev) => prev.filter((_, i) => i !== idx));
  const moveTask = (idx: number, dir: -1 | 1) => {
    setFormTasks((prev) => {
      const copy = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= copy.length) return copy;
      [copy[idx], copy[target]] = [copy[target]!, copy[idx]!];
      return copy;
    });
  };
  const updateTaskField = (idx: number, field: keyof TaskFormItem, value: string | number) => {
    setFormTasks((prev) => prev.map((t, i) => (i === idx ? { ...t, [field]: value } : t)));
  };

  // --- Progress percent ---
  const getProgress = (p: OnboardingProgress): number => {
    if (!p.taskProgress || p.taskProgress.length === 0) return 0;
    const done = p.taskProgress.filter((t) => t.completed).length;
    return Math.round((done / p.taskProgress.length) * 100);
  };

  // --- Template table columns ---
  const templateColumns: DataTableColumn<OnboardingTemplate & Record<string, unknown>>[] = [
    { id: 'name', label: 'Name', sortable: true },
    {
      id: 'department',
      label: 'Department',
      render: (row) => row.department?.name ?? '-',
    },
    {
      id: 'taskCount',
      label: 'Task Count',
      render: (row) => row.tasks?.length ?? 0,
    },
    {
      id: 'isActive',
      label: 'Active',
      render: (row) => (
        <Chip
          label={row.isActive ? 'Active' : 'Inactive'}
          color={row.isActive ? 'success' : 'default'}
          size="small"
          variant="filled"
        />
      ),
    },
    {
      id: 'actions',
      label: 'Actions',
      render: (row) => (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <IconButton size="small" onClick={(e) => { e.stopPropagation(); openEditTemplate(row as OnboardingTemplate); }}>
            <EditIcon fontSize="small" />
          </IconButton>
          {row.isActive && (
            <IconButton
              size="small"
              color="error"
              onClick={(e) => {
                e.stopPropagation();
                setDeactivateTarget(row as OnboardingTemplate);
              }}
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          )}
        </Box>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Onboarding"
        subtitle="Manage employee onboarding programs and templates"
        action={
          tab === 0 ? (
            <Button variant="contained" startIcon={<PersonAddIcon />} onClick={() => setAssignDialogOpen(true)}>
              Assign Onboarding
            </Button>
          ) : (
            <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateTemplate}>
              Create Template
            </Button>
          )
        }
      />

      <Tabs value={tab} onChange={(_, v) => setTab(v)}>
        <Tab label="Active Onboarding" />
        <Tab label="Templates" />
      </Tabs>

      {/* ================= Active Onboarding ================= */}
      <TabPanel value={tab} index={0}>
        {progressQuery.isLoading && (
          <Grid container spacing={2}>
            {[1, 2, 3].map((k) => (
              <Grid size={{ xs: 12, md: 6, lg: 4 }} key={k}>
                <Card variant="outlined">
                  <CardContent>
                    <Skeleton width="60%" height={28} />
                    <Skeleton width="40%" height={20} sx={{ mt: 1 }} />
                    <Skeleton height={8} sx={{ mt: 2, borderRadius: 1 }} />
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}

        {progressQuery.isError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            Failed to load onboarding progress. Please try again.
          </Alert>
        )}

        {!progressQuery.isLoading && progressItems.length === 0 && (
          <Alert severity="info">No active onboarding programs. Assign one to get started.</Alert>
        )}

        <Grid container spacing={2}>
          {progressItems.map((progress) => {
            const pct = getProgress(progress);
            const isExpanded = expandedId === progress.id;
            const emp = progress.employee;
            const firstName = emp?.firstName ?? 'Unknown';
            const lastName = emp?.lastName ?? '';

            return (
              <Grid size={{ xs: 12, md: 6, lg: 4 }} key={progress.id}>
                <Card variant="outlined">
                  <CardActionArea onClick={() => setExpandedId(isExpanded ? null : progress.id)}>
                    <CardContent>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                        <Avatar src={emp?.avatarUrl ?? undefined} sx={{ width: 40, height: 40, bgcolor: 'primary.main' }}>
                          {getInitials(firstName, lastName)}
                        </Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="subtitle1" fontWeight={600} noWrap>
                            {firstName} {lastName}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" noWrap>
                            {progress.template?.name ?? 'Template'}
                          </Typography>
                        </Box>
                        <StatusChip status={progress.status} size="small" />
                      </Box>

                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <LinearProgress
                          variant="determinate"
                          value={pct}
                          sx={{ flex: 1, height: 8, borderRadius: 4 }}
                          color={pct === 100 ? 'success' : 'primary'}
                        />
                        <Typography variant="caption" fontWeight={600} sx={{ minWidth: 36, textAlign: 'right' }}>
                          {pct}%
                        </Typography>
                      </Box>

                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
                        <Typography variant="caption" color="text.secondary">
                          Started: {progress.startedAt ? formatDate(progress.startedAt) : 'N/A'}
                        </Typography>
                        {isExpanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                      </Box>
                    </CardContent>
                  </CardActionArea>

                  <Collapse in={isExpanded}>
                    <Divider />
                    <List dense disablePadding>
                      {(progress.taskProgress ?? []).map((task: TaskProgress) => (
                        <ListItem key={task.taskId} disablePadding>
                          <ListItemButton
                            dense
                            onClick={() => handleTaskToggle(progress.id, task.taskId, task.completed)}
                            disabled={updateTaskMutation.isPending}
                          >
                            <ListItemIcon sx={{ minWidth: 36 }}>
                              <Checkbox
                                edge="start"
                                checked={task.completed}
                                tabIndex={-1}
                                disableRipple
                                size="small"
                              />
                            </ListItemIcon>
                            <ListItemText
                              primary={task.title}
                              secondary={task.completedAt ? `Completed ${formatDate(task.completedAt)}` : undefined}
                              primaryTypographyProps={{
                                sx: task.completed ? { textDecoration: 'line-through', color: 'text.secondary' } : {},
                              }}
                            />
                          </ListItemButton>
                        </ListItem>
                      ))}
                      {(!progress.taskProgress || progress.taskProgress.length === 0) && (
                        <ListItem>
                          <ListItemText primary="No tasks defined" secondary="This template has no tasks." />
                        </ListItem>
                      )}
                    </List>
                  </Collapse>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      </TabPanel>

      {/* ================= Templates ================= */}
      <TabPanel value={tab} index={1}>
        <DataTable
          columns={templateColumns}
          data={templates as (OnboardingTemplate & Record<string, unknown>)[]}
          loading={templatesQuery.isLoading}
          page={templatePage}
          pageSize={templatePageSize}
          total={totalTemplates}
          onPageChange={setTemplatePage}
          onPageSizeChange={setTemplatePageSize}
          emptyMessage="No onboarding templates found"
        />
      </TabPanel>

      {/* ================= Assign Dialog ================= */}
      <Dialog open={assignDialogOpen} onClose={() => setAssignDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Assign Onboarding</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
          <TextField
            select
            label="Employee"
            value={assignEmployeeId}
            onChange={(e) => setAssignEmployeeId(e.target.value)}
            fullWidth
          >
            {employees.map((emp) => (
              <MenuItem key={emp.id} value={emp.id}>
                {emp.firstName} {emp.lastName} ({emp.employeeNumber})
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Onboarding Template"
            value={assignTemplateId}
            onChange={(e) => setAssignTemplateId(e.target.value)}
            fullWidth
          >
            {templates.filter((t) => t.isActive).map((t) => (
              <MenuItem key={t.id} value={t.id}>
                {t.name}
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setAssignDialogOpen(false)} color="inherit">
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleAssign}
            disabled={!assignEmployeeId || !assignTemplateId || assignMutation.isPending}
          >
            {assignMutation.isPending ? 'Assigning...' : 'Assign'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ================= Template Create/Edit Dialog ================= */}
      <Dialog
        open={templateDialogOpen}
        onClose={() => setTemplateDialogOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { maxHeight: '90vh' } }}
      >
        <DialogTitle>{editingTemplate ? 'Edit Template' : 'Create Template'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
          <TextField
            label="Template Name"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            fullWidth
            required
          />
          <TextField
            label="Description"
            value={formDescription}
            onChange={(e) => setFormDescription(e.target.value)}
            fullWidth
            multiline
            rows={2}
          />
          <TextField
            select
            label="Department"
            value={formDepartmentId}
            onChange={(e) => setFormDepartmentId(e.target.value)}
            fullWidth
          >
            <MenuItem value="">None</MenuItem>
            {departments.map((d) => (
              <MenuItem key={d.id} value={d.id}>
                {d.name}
              </MenuItem>
            ))}
          </TextField>

          <Divider sx={{ my: 1 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography variant="subtitle1" fontWeight={600}>
              Tasks
            </Typography>
            <Button size="small" startIcon={<AddIcon />} onClick={addTask}>
              Add Task
            </Button>
          </Box>

          {formTasks.map((task, idx) => (
            <Card variant="outlined" key={idx} sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>
                  Task {idx + 1}
                </Typography>
                <IconButton size="small" disabled={idx === 0} onClick={() => moveTask(idx, -1)}>
                  <ArrowUpwardIcon fontSize="small" />
                </IconButton>
                <IconButton size="small" disabled={idx === formTasks.length - 1} onClick={() => moveTask(idx, 1)}>
                  <ArrowDownwardIcon fontSize="small" />
                </IconButton>
                <IconButton size="small" color="error" onClick={() => removeTask(idx)} disabled={formTasks.length <= 1}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Box>
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Title"
                    size="small"
                    fullWidth
                    required
                    value={task.title}
                    onChange={(e) => updateTaskField(idx, 'title', e.target.value)}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Assignee Role"
                    size="small"
                    fullWidth
                    value={task.assigneeRole}
                    onChange={(e) => updateTaskField(idx, 'assigneeRole', e.target.value)}
                    placeholder="e.g. HR, Manager"
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 9 }}>
                  <TextField
                    label="Description"
                    size="small"
                    fullWidth
                    value={task.description}
                    onChange={(e) => updateTaskField(idx, 'description', e.target.value)}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 3 }}>
                  <TextField
                    label="Due In (days)"
                    size="small"
                    fullWidth
                    type="number"
                    value={task.dueInDays}
                    onChange={(e) => updateTaskField(idx, 'dueInDays', parseInt(e.target.value, 10) || 0)}
                    inputProps={{ min: 0 }}
                  />
                </Grid>
              </Grid>
            </Card>
          ))}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setTemplateDialogOpen(false)} color="inherit">
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSaveTemplate}
            disabled={!formName || formTasks.some((t) => !t.title) || createTemplateMutation.isPending || updateTemplateMutation.isPending}
          >
            {(createTemplateMutation.isPending || updateTemplateMutation.isPending) ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ================= Deactivate Confirm ================= */}
      <ConfirmDialog
        open={!!deactivateTarget}
        title="Deactivate Template"
        message={`Are you sure you want to deactivate "${deactivateTarget?.name}"? Active onboarding assignments using this template will not be affected.`}
        confirmLabel="Deactivate"
        severity="warning"
        onConfirm={handleDeactivate}
        onCancel={() => setDeactivateTarget(null)}
      />
    </Box>
  );
};

export default OnboardingPage;
