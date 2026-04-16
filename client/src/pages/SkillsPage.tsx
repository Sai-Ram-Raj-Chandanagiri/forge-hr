import React, { useState, useMemo } from 'react';
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid2';
import Typography from '@mui/material/Typography';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import IconButton from '@mui/material/IconButton';
import Alert from '@mui/material/Alert';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Accordion from '@mui/material/Accordion';
import AccordionSummary from '@mui/material/AccordionSummary';
import AccordionDetails from '@mui/material/AccordionDetails';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { useSnackbar } from 'notistack';
import { differenceInDays, parseISO } from 'date-fns';

import PageHeader from '../components/common/PageHeader';
import DataTable, { type DataTableColumn } from '../components/common/DataTable';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { formatDate } from '../utils/format';
import { DEFAULT_PAGE_SIZE, SKILL_PROFICIENCY_COLORS, SKILL_PROFICIENCY_LABELS } from '../utils/constants';
import {
  useSkills,
  useCreateSkill,
  useUpdateSkill,
  useDeleteSkill,
} from '../hooks/useSkills';
import { useSkillsMatrixReport } from '../hooks/useReports';
import { useDepartments } from '../hooks/useDepartments';
import type { Skill, SkillProficiency, CreateSkillInput } from '../types';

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

// Proficiency color bar
const ProficiencyBar: React.FC<{
  breakdown: { proficiency: SkillProficiency; count: number }[];
}> = ({ breakdown }) => {
  const levels: SkillProficiency[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'];
  return (
    <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
      {levels.map((level) => {
        const entry = breakdown.find((b) => b.proficiency === level);
        const count = entry?.count ?? 0;
        return (
          <Chip
            key={level}
            label={`${(SKILL_PROFICIENCY_LABELS[level] || level).charAt(0)}:${count}`}
            size="small"
            color={(SKILL_PROFICIENCY_COLORS[level] || 'default') as 'default' | 'info' | 'primary' | 'success'}
            variant="filled"
            sx={{ fontSize: '0.7rem', height: 22, minWidth: 40 }}
            title={`${SKILL_PROFICIENCY_LABELS[level] || level}: ${count}`}
          />
        );
      })}
    </Box>
  );
};

// =============================================================
// SkillsPage
// =============================================================
const SkillsPage: React.FC = () => {
  const { enqueueSnackbar } = useSnackbar();
  const [tab, setTab] = useState(0);

  // Filters
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Catalog state
  const [catalogPage, setCatalogPage] = useState(0);
  const [catalogPageSize, setCatalogPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [skillDialogOpen, setSkillDialogOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Skill | null>(null);

  // Skill form
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formDescription, setFormDescription] = useState('');

  // --- Queries ---
  const matrixQuery = useSkillsMatrixReport({
    departmentId: departmentFilter || undefined,
    category: categoryFilter || undefined,
  });
  const skillsQuery = useSkills({
    page: catalogPage + 1,
    pageSize: catalogPageSize,
    category: categoryFilter || undefined,
  });
  const departmentsQuery = useDepartments({ pageSize: 200 });

  // --- Mutations ---
  const createMutation = useCreateSkill();
  const updateMutation = useUpdateSkill();
  const deleteMutation = useDeleteSkill();

  // --- Derived ---
  const matrixSkills = matrixQuery.data?.data?.skills ?? [];
  const catalogSkills = skillsQuery.data?.data ?? [];
  const totalCatalog = skillsQuery.data?.meta?.total ?? catalogSkills.length;
  const departments = departmentsQuery.data?.data ?? [];

  // Collect unique categories from matrix
  const categories = useMemo(() => {
    const cats = new Set<string>();
    matrixSkills.forEach((s) => cats.add(s.category));
    catalogSkills.forEach((s) => cats.add(s.category));
    return Array.from(cats).sort();
  }, [matrixSkills, catalogSkills]);

  // Expiring certifications: derive from employee skills if they have certifiedAt
  // Since we don't have a dedicated endpoint, we compute from skills with employeeSkills
  const expiringCerts = useMemo(() => {
    const items: { employeeName: string; skillName: string; expiryDate: string; daysUntil: number }[] = [];
    for (const skill of catalogSkills) {
      if (!skill.employeeSkills) continue;
      for (const es of skill.employeeSkills) {
        if (es.certifiedAt) {
          // Assume certification expires 1 year after certifiedAt
          const certDate = parseISO(es.certifiedAt);
          const expiryDate = new Date(certDate);
          expiryDate.setFullYear(expiryDate.getFullYear() + 1);
          const daysUntil = differenceInDays(expiryDate, new Date());
          if (daysUntil <= 30) {
            const empName = es.employee
              ? `${es.employee.firstName} ${es.employee.lastName}`
              : 'Unknown';
            items.push({
              employeeName: empName,
              skillName: skill.name,
              expiryDate: expiryDate.toISOString(),
              daysUntil,
            });
          }
        }
      }
    }
    return items.sort((a, b) => a.daysUntil - b.daysUntil);
  }, [catalogSkills]);

  // --- Handlers ---
  const openCreateSkill = () => {
    setEditingSkill(null);
    setFormName('');
    setFormCategory('');
    setFormDescription('');
    setSkillDialogOpen(true);
  };

  const openEditSkill = (s: Skill) => {
    setEditingSkill(s);
    setFormName(s.name);
    setFormCategory(s.category);
    setFormDescription(s.description ?? '');
    setSkillDialogOpen(true);
  };

  const handleSaveSkill = () => {
    const payload: CreateSkillInput = {
      name: formName,
      category: formCategory,
      description: formDescription || undefined,
    };

    if (editingSkill) {
      updateMutation.mutate(
        { id: editingSkill.id, data: payload },
        {
          onSuccess: () => {
            enqueueSnackbar('Skill updated', { variant: 'success' });
            setSkillDialogOpen(false);
          },
          onError: () => enqueueSnackbar('Failed to update skill', { variant: 'error' }),
        },
      );
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => {
          enqueueSnackbar('Skill created', { variant: 'success' });
          setSkillDialogOpen(false);
        },
        onError: () => enqueueSnackbar('Failed to create skill', { variant: 'error' }),
      });
    }
  };

  const handleDeleteSkill = () => {
    if (!deleteTarget) return;
    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => {
        enqueueSnackbar('Skill deleted', { variant: 'success' });
        setDeleteTarget(null);
      },
      onError: () => enqueueSnackbar('Failed to delete skill', { variant: 'error' }),
    });
  };

  // --- Catalog columns ---
  const catalogColumns: DataTableColumn<Skill & Record<string, unknown>>[] = [
    { id: 'name', label: 'Name', sortable: true },
    { id: 'category', label: 'Category', sortable: true },
    {
      id: 'description',
      label: 'Description',
      render: (row) => (
        <Typography variant="body2" noWrap sx={{ maxWidth: 300 }}>
          {row.description ?? '-'}
        </Typography>
      ),
    },
    {
      id: 'employeeCount',
      label: 'Employees',
      render: (row) => row.employeeSkills?.length ?? 0,
    },
    {
      id: 'actions',
      label: 'Actions',
      render: (row) => (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <IconButton size="small" onClick={(e) => { e.stopPropagation(); openEditSkill(row as Skill); }}>
            <EditIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            color="error"
            onClick={(e) => { e.stopPropagation(); setDeleteTarget(row as Skill); }}
          >
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Box>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Skills & Certifications"
        subtitle="Manage skills matrix, catalog, and certifications"
        action={
          tab === 1 ? (
            <Button variant="contained" startIcon={<AddIcon />} onClick={openCreateSkill}>
              Add Skill
            </Button>
          ) : undefined
        }
      />

      {/* Expiring certifications alert */}
      {expiringCerts.length > 0 && (
        <Alert severity="warning" icon={<WarningAmberIcon />} sx={{ mb: 2 }}>
          {expiringCerts.length} certification{expiringCerts.length === 1 ? '' : 's'} expiring within 30 days.
        </Alert>
      )}

      <Tabs value={tab} onChange={(_, v) => setTab(v)}>
        <Tab label="Skills Matrix" />
        <Tab label="Skill Catalog" />
      </Tabs>

      {/* ================= Skills Matrix ================= */}
      <TabPanel value={tab} index={0}>
        {/* Filters */}
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField
            select
            label="Department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            size="small"
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All Departments</MenuItem>
            {departments.map((d) => (
              <MenuItem key={d.id} value={d.id}>
                {d.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            size="small"
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All Categories</MenuItem>
            {categories.map((c) => (
              <MenuItem key={c} value={c}>
                {c}
              </MenuItem>
            ))}
          </TextField>
        </Box>

        {matrixQuery.isLoading && (
          <Paper variant="outlined">
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    {['Skill Name', 'Category', 'Total', 'Proficiency Breakdown'].map((h) => (
                      <TableCell key={h} sx={{ fontWeight: 600, bgcolor: 'action.hover' }}>
                        <Skeleton width={80} />
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {[1, 2, 3, 4, 5].map((k) => (
                    <TableRow key={k}>
                      <TableCell><Skeleton /></TableCell>
                      <TableCell><Skeleton width={60} /></TableCell>
                      <TableCell><Skeleton width={40} /></TableCell>
                      <TableCell><Skeleton width={200} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        )}

        {matrixQuery.isError && (
          <Alert severity="error">Failed to load skills matrix.</Alert>
        )}

        {!matrixQuery.isLoading && matrixSkills.length === 0 && !matrixQuery.isError && (
          <Alert severity="info">No skills data found. Add skills to the catalog first.</Alert>
        )}

        {!matrixQuery.isLoading && matrixSkills.length > 0 && (
          <Paper variant="outlined">
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600, bgcolor: 'action.hover' }}>Skill Name</TableCell>
                    <TableCell sx={{ fontWeight: 600, bgcolor: 'action.hover' }}>Category</TableCell>
                    <TableCell sx={{ fontWeight: 600, bgcolor: 'action.hover' }} align="center">Total Employees</TableCell>
                    <TableCell sx={{ fontWeight: 600, bgcolor: 'action.hover' }}>Proficiency Breakdown</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {matrixSkills.map((skill, idx) => (
                    <TableRow key={skill.skillName} sx={{ bgcolor: idx % 2 === 1 ? 'action.hover' : 'transparent' }}>
                      <TableCell>
                        <Typography variant="body2" fontWeight={500}>{skill.skillName}</Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={skill.category} size="small" variant="outlined" />
                      </TableCell>
                      <TableCell align="center">
                        <Typography variant="body2" fontWeight={600}>{skill.totalEmployees}</Typography>
                      </TableCell>
                      <TableCell>
                        <ProficiencyBar breakdown={skill.proficiencyBreakdown} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        )}

        {/* Expiring certifications section */}
        {expiringCerts.length > 0 && (
          <Accordion sx={{ mt: 3 }} defaultExpanded>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <WarningAmberIcon color="warning" fontSize="small" />
                <Typography variant="subtitle1" fontWeight={600}>
                  Expiring Certifications ({expiringCerts.length})
                </Typography>
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>Employee Name</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Skill</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Expiry Date</TableCell>
                      <TableCell sx={{ fontWeight: 600 }} align="right">Days Until Expiry</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {expiringCerts.map((cert, idx) => (
                      <TableRow key={idx}>
                        <TableCell>{cert.employeeName}</TableCell>
                        <TableCell>{cert.skillName}</TableCell>
                        <TableCell>{formatDate(cert.expiryDate)}</TableCell>
                        <TableCell align="right">
                          <Typography
                            variant="body2"
                            fontWeight={600}
                            color={cert.daysUntil < 7 ? 'error.main' : 'warning.main'}
                          >
                            {cert.daysUntil < 0 ? `${Math.abs(cert.daysUntil)} days overdue` : `${cert.daysUntil} days`}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </AccordionDetails>
          </Accordion>
        )}
      </TabPanel>

      {/* ================= Skill Catalog ================= */}
      <TabPanel value={tab} index={1}>
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField
            select
            label="Category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            size="small"
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All Categories</MenuItem>
            {categories.map((c) => (
              <MenuItem key={c} value={c}>
                {c}
              </MenuItem>
            ))}
          </TextField>
        </Box>

        <DataTable
          columns={catalogColumns}
          data={catalogSkills as (Skill & Record<string, unknown>)[]}
          loading={skillsQuery.isLoading}
          page={catalogPage}
          pageSize={catalogPageSize}
          total={totalCatalog}
          onPageChange={setCatalogPage}
          onPageSizeChange={setCatalogPageSize}
          emptyMessage="No skills found"
        />
      </TabPanel>

      {/* ================= Create/Edit Skill Dialog ================= */}
      <Dialog open={skillDialogOpen} onClose={() => setSkillDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingSkill ? 'Edit Skill' : 'Add Skill'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
          <TextField
            label="Skill Name"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            fullWidth
            required
          />
          <TextField
            label="Category"
            value={formCategory}
            onChange={(e) => setFormCategory(e.target.value)}
            fullWidth
            required
            placeholder="e.g. Technical, Leadership, Communication"
          />
          <TextField
            label="Description"
            value={formDescription}
            onChange={(e) => setFormDescription(e.target.value)}
            fullWidth
            multiline
            rows={3}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setSkillDialogOpen(false)} color="inherit">
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSaveSkill}
            disabled={!formName || !formCategory || createMutation.isPending || updateMutation.isPending}
          >
            {(createMutation.isPending || updateMutation.isPending) ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ================= Delete Confirm ================= */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Skill"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This will remove it from all employees.`}
        confirmLabel="Delete"
        severity="error"
        onConfirm={handleDeleteSkill}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
};

export default SkillsPage;
