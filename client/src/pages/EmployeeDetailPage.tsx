import React, { useState } from 'react';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid2';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Skeleton from '@mui/material/Skeleton';
import Alert from '@mui/material/Alert';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemAvatar from '@mui/material/ListItemAvatar';
import ListItemText from '@mui/material/ListItemText';
import ListItemSecondaryAction from '@mui/material/ListItemSecondaryAction';
import Tooltip from '@mui/material/Tooltip';
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import PersonOffIcon from '@mui/icons-material/PersonOff';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import AddIcon from '@mui/icons-material/Add';
import DescriptionIcon from '@mui/icons-material/Description';
import BadgeIcon from '@mui/icons-material/Badge';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import ArticleIcon from '@mui/icons-material/Article';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';

import PageHeader from '../components/common/PageHeader';
import DataTable from '../components/common/DataTable';
import type { DataTableColumn } from '../components/common/DataTable';
import StatusChip from '../components/common/StatusChip';
import EmptyState from '../components/common/EmptyState';
import {
  useEmployee,
  useUpdateEmployee,
  useEmployeeAttendance,
  useEmployeeLeaves,
  useEmployeeSkills,
  useEmployeeDocuments,
  useDirectReports,
} from '../hooks/useEmployees';
import { useSkills, useAddEmployeeSkill, useRemoveEmployeeSkill } from '../hooks/useSkills';
import { useUploadDocument, useDeleteDocument } from '../hooks/useDocuments';
import { useLeaveBalances } from '../hooks/useLeaves';
import { formatDate, formatDateTime, formatCurrency, getInitials } from '../utils/format';
import {
  SKILL_PROFICIENCY_COLORS,
  SKILL_PROFICIENCY_LABELS,
  EMPLOYEE_TYPE_LABELS,
} from '../utils/constants';
import type {
  Attendance,
  LeaveRequest,
  LeaveBalance,
  EmployeeSkill,
  Document as DocType,
  Employee,
  SkillProficiency,
  DocumentType,
} from '../types';

// ---- Tab Panel Helper ----
interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}
function TabPanel({ children, value, index }: TabPanelProps) {
  if (value !== index) return null;
  return <Box sx={{ pt: 3 }}>{children}</Box>;
}

// ---- Document Type Icons ----
const DOC_TYPE_ICON: Record<string, React.ReactNode> = {
  RESUME: <ArticleIcon />,
  ID_PROOF: <BadgeIcon />,
  CONTRACT: <DescriptionIcon />,
  CERTIFICATE: <InsertDriveFileIcon />,
  OTHER: <InsertDriveFileIcon />,
};

// ---- Loading Skeleton ----
function DetailSkeleton() {
  return (
    <Box>
      <Stack direction="row" spacing={3} sx={{ mb: 4 }}>
        <Skeleton variant="circular" width={80} height={80} />
        <Box sx={{ flex: 1 }}>
          <Skeleton width={240} height={36} />
          <Skeleton width={160} height={24} />
          <Skeleton width={200} height={20} />
        </Box>
      </Stack>
      <Skeleton variant="rectangular" height={48} sx={{ mb: 2 }} />
      <Skeleton variant="rectangular" height={400} />
    </Box>
  );
}

// ===========================================================================
// Main Component
// ===========================================================================
const EmployeeDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();

  const { data, isLoading, error } = useEmployee(id!);
  const employee = data?.data;

  const [tab, setTab] = useState(0);

  // Mutations
  const updateMutation = useUpdateEmployee();

  // Terminate dialog
  const [terminateOpen, setTerminateOpen] = useState(false);
  const handleTerminate = () => {
    if (!id) return;
    updateMutation.mutate(
      { id, data: { status: 'TERMINATED', terminationDate: new Date().toISOString() } },
      {
        onSuccess: () => {
          enqueueSnackbar('Employee terminated.', { variant: 'warning' });
          setTerminateOpen(false);
        },
        onError: () => enqueueSnackbar('Failed to terminate employee.', { variant: 'error' }),
      },
    );
  };

  if (isLoading) {
    return (
      <Box>
        <PageHeader
          title="Employee"
          breadcrumbs={[{ label: 'Employees', href: '/employees' }, { label: 'Loading...' }]}
        />
        <DetailSkeleton />
      </Box>
    );
  }

  if (error || !employee) {
    return (
      <Box>
        <PageHeader
          title="Employee"
          breadcrumbs={[{ label: 'Employees', href: '/employees' }, { label: 'Not Found' }]}
        />
        <Alert severity="error">Employee not found or an error occurred.</Alert>
      </Box>
    );
  }

  const fullName = `${employee.firstName} ${employee.lastName}`;

  return (
    <Box>
      <PageHeader
        title={fullName}
        breadcrumbs={[{ label: 'Employees', href: '/employees' }, { label: fullName }]}
        action={
          <Stack direction="row" spacing={1}>
            <Button
              variant="outlined"
              startIcon={<EditIcon />}
              onClick={() => navigate(`/employees/${id}/edit`)}
            >
              Edit
            </Button>
            {employee.status !== 'TERMINATED' && (
              <Button
                variant="outlined"
                color="error"
                startIcon={<PersonOffIcon />}
                onClick={() => setTerminateOpen(true)}
              >
                Terminate
              </Button>
            )}
          </Stack>
        }
      />

      {/* Header Section */}
      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          <Stack direction="row" spacing={3} alignItems="center" flexWrap="wrap">
            <Avatar
              src={employee.avatarUrl || undefined}
              sx={{ width: 80, height: 80, fontSize: 28, bgcolor: 'primary.main' }}
            >
              {getInitials(employee.firstName, employee.lastName)}
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 200 }}>
              <Typography variant="h5" fontWeight={700}>
                {fullName}
              </Typography>
              <Typography variant="body1" color="text.secondary">
                {employee.position?.title ?? 'No Position'} &mdash; {employee.department?.name ?? 'No Department'}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 1 }} alignItems="center">
                <StatusChip status={employee.status} />
                <Chip
                  label={(EMPLOYEE_TYPE_LABELS[employee.type] || employee.type)}
                  size="small"
                  variant="outlined"
                />
              </Stack>
            </Box>
            <Stack direction="row" spacing={2} alignItems="center">
              {employee.email && (
                <Tooltip title={employee.email}>
                  <IconButton href={`mailto:${employee.email}`} size="small" color="primary">
                    <EmailIcon />
                  </IconButton>
                </Tooltip>
              )}
              {employee.phone && (
                <Tooltip title={employee.phone}>
                  <IconButton href={`tel:${employee.phone}`} size="small" color="primary">
                    <PhoneIcon />
                  </IconButton>
                </Tooltip>
              )}
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
        <Tab label="Overview" />
        <Tab label="Attendance" />
        <Tab label="Leaves" />
        <Tab label="Skills" />
        <Tab label="Documents" />
        <Tab label="Direct Reports" />
      </Tabs>
      <Divider />

      <TabPanel value={tab} index={0}>
        <OverviewTab employee={employee} />
      </TabPanel>
      <TabPanel value={tab} index={1}>
        <AttendanceTab employeeId={id!} />
      </TabPanel>
      <TabPanel value={tab} index={2}>
        <LeavesTab employeeId={id!} />
      </TabPanel>
      <TabPanel value={tab} index={3}>
        <SkillsTab employeeId={id!} />
      </TabPanel>
      <TabPanel value={tab} index={4}>
        <DocumentsTab employeeId={id!} />
      </TabPanel>
      <TabPanel value={tab} index={5}>
        <DirectReportsTab employeeId={id!} />
      </TabPanel>

      {/* Terminate Confirmation Dialog */}
      <Dialog open={terminateOpen} onClose={() => setTerminateOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Confirm Termination</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to terminate <strong>{fullName}</strong>? This action will set their status to Terminated.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTerminateOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleTerminate}
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? 'Terminating...' : 'Terminate'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

// ===========================================================================
// Overview Tab
// ===========================================================================
function OverviewTab({ employee }: { employee: Employee }) {
  const InfoRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
    <Box sx={{ display: 'flex', py: 1 }}>
      <Typography variant="body2" color="text.secondary" sx={{ width: 180, flexShrink: 0, fontWeight: 500 }}>
        {label}
      </Typography>
      <Typography variant="body2">{value || '-'}</Typography>
    </Box>
  );

  return (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12, md: 6 }}>
        <Card variant="outlined">
          <CardHeader title="Personal Information" titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }} />
          <CardContent sx={{ pt: 0 }}>
            <InfoRow label="Date of Birth" value={employee.dateOfBirth ? formatDate(employee.dateOfBirth) : null} />
            <InfoRow
              label="Gender"
              value={employee.gender?.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) ?? null}
            />
            <InfoRow label="Email" value={employee.email} />
            <InfoRow label="Phone" value={employee.phone} />
            <Divider sx={{ my: 1 }} />
            <InfoRow label="Address" value={employee.address} />
            <InfoRow label="City" value={employee.city} />
            <InfoRow label="State" value={employee.state} />
            <InfoRow label="Country" value={employee.country} />
          </CardContent>
        </Card>
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <Card variant="outlined">
          <CardHeader title="Employment Details" titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }} />
          <CardContent sx={{ pt: 0 }}>
            <InfoRow label="Employee ID" value={employee.employeeNumber} />
            <InfoRow label="Hire Date" value={formatDate(employee.hireDate)} />
            <InfoRow label="Salary" value={`${formatCurrency(employee.salary)} / ${employee.salaryFrequency.toLowerCase()}`} />
            <InfoRow label="Manager" value={employee.manager ? `${employee.manager.firstName} ${employee.manager.lastName}` : null} />
            {employee.terminationDate && (
              <InfoRow label="Termination Date" value={formatDate(employee.terminationDate)} />
            )}
            <Divider sx={{ my: 1 }} />
            <InfoRow label="Emergency Contact" value={employee.emergencyContactName} />
            <InfoRow label="Emergency Phone" value={employee.emergencyContactPhone} />
            <InfoRow label="Relation" value={employee.emergencyContactRelation} />
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );
}

// ===========================================================================
// Attendance Tab
// ===========================================================================
function AttendanceTab({ employeeId }: { employeeId: string }) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const { data, isLoading } = useEmployeeAttendance(employeeId);
  const records = data?.data ?? [];

  const columns: DataTableColumn<Attendance>[] = [
    { id: 'date', label: 'Date', sortable: true, render: (r) => formatDate(r.date) },
    { id: 'status', label: 'Status', render: (r) => <StatusChip status={r.status} /> },
    { id: 'checkInTime', label: 'Check In', render: (r) => (r.checkInTime ? formatDateTime(r.checkInTime) : '-') },
    { id: 'checkOutTime', label: 'Check Out', render: (r) => (r.checkOutTime ? formatDateTime(r.checkOutTime) : '-') },
    { id: 'hoursWorked', label: 'Hours', render: (r) => (r.hoursWorked != null ? `${r.hoursWorked.toFixed(1)}h` : '-') },
    { id: 'notes', label: 'Notes', render: (r) => r.notes ?? '-' },
  ];

  // Summary stats
  const presentCount = records.filter((r) => r.status === 'PRESENT').length;
  const absentCount = records.filter((r) => r.status === 'ABSENT').length;
  const lateCount = records.filter((r) => r.status === 'LATE').length;

  return (
    <Box>
      <Stack direction="row" spacing={2} sx={{ mb: 3 }}>
        <Chip label={`Present: ${presentCount}`} color="success" variant="outlined" />
        <Chip label={`Absent: ${absentCount}`} color="error" variant="outlined" />
        <Chip label={`Late: ${lateCount}`} color="warning" variant="outlined" />
        <Chip label={`Total Records: ${records.length}`} variant="outlined" />
      </Stack>
      <DataTable<Attendance>
        columns={columns}
        data={records.slice(page * pageSize, page * pageSize + pageSize)}
        loading={isLoading}
        page={page}
        pageSize={pageSize}
        total={records.length}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        emptyMessage="No attendance records found"
      />
    </Box>
  );
}

// ===========================================================================
// Leaves Tab
// ===========================================================================
function LeavesTab({ employeeId }: { employeeId: string }) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const { data: leavesData, isLoading: leavesLoading } = useEmployeeLeaves(employeeId);
  const { data: balancesData, isLoading: balancesLoading } = useLeaveBalances({ employeeId, year: new Date().getFullYear() });

  const leaves = leavesData?.data ?? [];
  const balances: LeaveBalance[] = balancesData?.data ?? [];

  const columns: DataTableColumn<LeaveRequest>[] = [
    { id: 'leaveType', label: 'Type', render: (r) => r.leaveType?.name ?? '-' },
    { id: 'startDate', label: 'Start', render: (r) => formatDate(r.startDate) },
    { id: 'endDate', label: 'End', render: (r) => formatDate(r.endDate) },
    { id: 'totalDays', label: 'Days', render: (r) => r.totalDays },
    { id: 'status', label: 'Status', render: (r) => <StatusChip status={r.status} /> },
    { id: 'reason', label: 'Reason', render: (r) => r.reason ?? '-' },
  ];

  return (
    <Box>
      {/* Leave Balances */}
      {balancesLoading ? (
        <Stack direction="row" spacing={2} sx={{ mb: 3 }}>
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} variant="rectangular" width={220} height={100} sx={{ borderRadius: 1 }} />
          ))}
        </Stack>
      ) : balances.length > 0 ? (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          {balances.map((bal) => {
            const total = bal.totalDays + bal.carriedForwardDays;
            const usedPercent = total > 0 ? (bal.usedDays / total) * 100 : 0;
            return (
              <Grid size={{ xs: 12, sm: 6, md: 4 }} key={bal.id}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                      {bal.leaveType?.name ?? 'Leave'}
                    </Typography>
                    <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                      <Typography variant="caption" color="text.secondary">Used: {bal.usedDays}</Typography>
                      <Typography variant="caption" color="text.secondary">Total: {total}</Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={Math.min(usedPercent, 100)}
                      color={usedPercent > 80 ? 'error' : usedPercent > 50 ? 'warning' : 'primary'}
                      sx={{ height: 8, borderRadius: 4 }}
                    />
                    <Typography variant="body2" fontWeight={600} sx={{ mt: 1 }}>
                      {bal.remainingDays} days remaining
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      ) : null}

      {/* Leave History */}
      <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
        Leave Request History
      </Typography>
      <DataTable<LeaveRequest>
        columns={columns}
        data={leaves.slice(page * pageSize, page * pageSize + pageSize)}
        loading={leavesLoading}
        page={page}
        pageSize={pageSize}
        total={leaves.length}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        emptyMessage="No leave requests found"
      />
    </Box>
  );
}

// ===========================================================================
// Skills Tab
// ===========================================================================
function SkillsTab({ employeeId }: { employeeId: string }) {
  const { data, isLoading } = useEmployeeSkills(employeeId);
  const { data: catalogData } = useSkills();
  const addSkillMutation = useAddEmployeeSkill();
  const removeSkillMutation = useRemoveEmployeeSkill();
  const { enqueueSnackbar } = useSnackbar();

  const employeeSkills: EmployeeSkill[] = data?.data ?? [];
  const allSkills = catalogData?.data ?? [];

  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedSkillId, setSelectedSkillId] = useState('');
  const [proficiency, setProficiency] = useState<SkillProficiency>('INTERMEDIATE');

  const existingSkillIds = new Set(employeeSkills.map((es) => es.skillId));
  const availableSkills = allSkills.filter((s) => !existingSkillIds.has(s.id));

  const handleAddSkill = () => {
    if (!selectedSkillId) return;
    addSkillMutation.mutate(
      { employeeId, skillId: selectedSkillId, proficiency },
      {
        onSuccess: () => {
          enqueueSnackbar('Skill added.', { variant: 'success' });
          setDialogOpen(false);
          setSelectedSkillId('');
          setProficiency('INTERMEDIATE');
        },
        onError: () => enqueueSnackbar('Failed to add skill.', { variant: 'error' }),
      },
    );
  };

  const handleRemove = (esId: string) => {
    removeSkillMutation.mutate(esId, {
      onSuccess: () => enqueueSnackbar('Skill removed.', { variant: 'info' }),
      onError: () => enqueueSnackbar('Failed to remove skill.', { variant: 'error' }),
    });
  };

  if (isLoading) {
    return (
      <Stack direction="row" spacing={1} flexWrap="wrap">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} variant="rectangular" width={140} height={32} sx={{ borderRadius: 2 }} />
        ))}
      </Stack>
    );
  }

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={600}>
          Skills ({employeeSkills.length})
        </Typography>
        <Button variant="outlined" size="small" startIcon={<AddIcon />} onClick={() => setDialogOpen(true)}>
          Add Skill
        </Button>
      </Stack>

      {employeeSkills.length === 0 ? (
        <EmptyState title="No skills" message="Add skills to this employee's profile." />
      ) : (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {employeeSkills.map((es) => (
            <Chip
              key={es.id}
              label={`${es.skill?.name ?? 'Skill'} - ${(SKILL_PROFICIENCY_LABELS[es.proficiency] || es.proficiency)}`}
              color={(SKILL_PROFICIENCY_COLORS[es.proficiency] || 'default') as 'default'}
              variant="filled"
              onDelete={() => handleRemove(es.id)}
              sx={{ mb: 1 }}
            />
          ))}
        </Stack>
      )}

      {/* Add Skill Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Add Skill</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Skill</InputLabel>
              <Select value={selectedSkillId} label="Skill" onChange={(e) => setSelectedSkillId(e.target.value)}>
                {availableSkills.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name} ({s.category})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth size="small">
              <InputLabel>Proficiency</InputLabel>
              <Select
                value={proficiency}
                label="Proficiency"
                onChange={(e) => setProficiency(e.target.value as SkillProficiency)}
              >
                <MenuItem value="BEGINNER">Beginner</MenuItem>
                <MenuItem value="INTERMEDIATE">Intermediate</MenuItem>
                <MenuItem value="ADVANCED">Advanced</MenuItem>
                <MenuItem value="EXPERT">Expert</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleAddSkill}
            disabled={!selectedSkillId || addSkillMutation.isPending}
          >
            {addSkillMutation.isPending ? 'Adding...' : 'Add'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ===========================================================================
// Documents Tab
// ===========================================================================
function DocumentsTab({ employeeId }: { employeeId: string }) {
  const { data, isLoading } = useEmployeeDocuments(employeeId);
  const uploadMutation = useUploadDocument();
  const deleteMutation = useDeleteDocument();
  const { enqueueSnackbar } = useSnackbar();

  const documents: DocType[] = data?.data ?? [];

  const [uploadOpen, setUploadOpen] = useState(false);
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState<DocumentType>('OTHER');
  const [docDescription, setDocDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const handleUpload = () => {
    if (!selectedFile || !docName) return;
    uploadMutation.mutate(
      { employeeId, file: selectedFile, meta: { name: docName, type: docType, description: docDescription || undefined } },
      {
        onSuccess: () => {
          enqueueSnackbar('Document uploaded.', { variant: 'success' });
          setUploadOpen(false);
          setDocName('');
          setDocType('OTHER');
          setDocDescription('');
          setSelectedFile(null);
        },
        onError: () => enqueueSnackbar('Failed to upload document.', { variant: 'error' }),
      },
    );
  };

  const handleDelete = (docId: string) => {
    deleteMutation.mutate(docId, {
      onSuccess: () => enqueueSnackbar('Document deleted.', { variant: 'info' }),
      onError: () => enqueueSnackbar('Failed to delete document.', { variant: 'error' }),
    });
  };

  if (isLoading) {
    return (
      <Box>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} height={60} sx={{ mb: 1 }} />
        ))}
      </Box>
    );
  }

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={600}>
          Documents ({documents.length})
        </Typography>
        <Button variant="outlined" size="small" startIcon={<UploadFileIcon />} onClick={() => setUploadOpen(true)}>
          Upload
        </Button>
      </Stack>

      {documents.length === 0 ? (
        <EmptyState title="No documents" message="Upload documents for this employee." />
      ) : (
        <List>
          {documents.map((doc) => (
            <ListItem key={doc.id} divider>
              <ListItemAvatar>
                <Avatar variant="rounded" sx={{ bgcolor: 'action.hover' }}>
                  {(DOC_TYPE_ICON[doc.type] || <InsertDriveFileIcon />)}
                </Avatar>
              </ListItemAvatar>
              <ListItemText
                primary={doc.name}
                secondary={`${doc.type.replace(/_/g, ' ')} | Uploaded ${formatDate(doc.createdAt)}${doc.fileSize ? ` | ${(doc.fileSize / 1024).toFixed(0)} KB` : ''}`}
              />
              <ListItemSecondaryAction>
                <Tooltip title="Delete">
                  <IconButton
                    edge="end"
                    size="small"
                    onClick={() => handleDelete(doc.id)}
                    disabled={deleteMutation.isPending}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </ListItemSecondaryAction>
            </ListItem>
          ))}
        </List>
      )}

      {/* Upload Dialog */}
      <Dialog open={uploadOpen} onClose={() => setUploadOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Upload Document</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Document Name"
              size="small"
              fullWidth
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
            />
            <FormControl fullWidth size="small">
              <InputLabel>Type</InputLabel>
              <Select value={docType} label="Type" onChange={(e) => setDocType(e.target.value as DocumentType)}>
                <MenuItem value="RESUME">Resume</MenuItem>
                <MenuItem value="ID_PROOF">ID Proof</MenuItem>
                <MenuItem value="CONTRACT">Contract</MenuItem>
                <MenuItem value="CERTIFICATE">Certificate</MenuItem>
                <MenuItem value="OTHER">Other</MenuItem>
              </Select>
            </FormControl>
            <TextField
              label="Description"
              size="small"
              fullWidth
              multiline
              rows={2}
              value={docDescription}
              onChange={(e) => setDocDescription(e.target.value)}
            />
            <Button variant="outlined" component="label">
              {selectedFile ? selectedFile.name : 'Choose File'}
              <input
                type="file"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setSelectedFile(file);
                }}
              />
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUploadOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleUpload}
            disabled={!selectedFile || !docName || uploadMutation.isPending}
          >
            {uploadMutation.isPending ? 'Uploading...' : 'Upload'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// ===========================================================================
// Direct Reports Tab
// ===========================================================================
function DirectReportsTab({ employeeId }: { employeeId: string }) {
  const { data, isLoading } = useDirectReports(employeeId);
  const navigate = useNavigate();
  const reports: Employee[] = data?.data ?? [];

  if (isLoading) {
    return (
      <Grid container spacing={2}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Grid size={{ xs: 12, sm: 6, md: 4 }} key={i}>
            <Skeleton variant="rectangular" height={120} sx={{ borderRadius: 1 }} />
          </Grid>
        ))}
      </Grid>
    );
  }

  if (reports.length === 0) {
    return <EmptyState title="No direct reports" message="This employee does not manage anyone." />;
  }

  return (
    <Grid container spacing={2}>
      {reports.map((emp) => (
        <Grid size={{ xs: 12, sm: 6, md: 4 }} key={emp.id}>
          <Card
            variant="outlined"
            sx={{ cursor: 'pointer', '&:hover': { borderColor: 'primary.main' } }}
            onClick={() => navigate(`/employees/${emp.id}`)}
          >
            <CardContent>
              <Stack direction="row" spacing={2} alignItems="center">
                <Avatar
                  src={emp.avatarUrl || undefined}
                  sx={{ width: 48, height: 48, bgcolor: 'primary.main' }}
                >
                  {getInitials(emp.firstName, emp.lastName)}
                </Avatar>
                <Box>
                  <Typography variant="body1" fontWeight={600}>
                    {emp.firstName} {emp.lastName}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {emp.position?.title ?? 'No Position'}
                  </Typography>
                  <StatusChip status={emp.status} />
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}

export default EmployeeDetailPage;
