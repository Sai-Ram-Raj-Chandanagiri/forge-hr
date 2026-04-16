import React, { useEffect } from 'react';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid2';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import Chip from '@mui/material/Chip';
import InputAdornment from '@mui/material/InputAdornment';
import { useNavigate } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useSnackbar } from 'notistack';

import PageHeader from '../components/common/PageHeader';
import { useCreateEmployee } from '../hooks/useEmployees';
import { useEmployees } from '../hooks/useEmployees';
import { useDepartments } from '../hooks/useDepartments';
import { usePositions } from '../hooks/usePositions';
import type { EmployeeType, Gender, SalaryFrequency } from '../types';

// ---- Validation Schema ----
const employeeSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['MALE', 'FEMALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY']).optional(),
  bio: z.string().optional(),

  type: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN', 'VOLUNTEER']),
  departmentId: z.string().min(1, 'Department is required'),
  positionId: z.string().min(1, 'Position is required'),
  managerId: z.string().optional(),
  hireDate: z.string().min(1, 'Hire date is required'),

  salary: z.coerce.number().min(0, 'Salary must be positive'),
  salaryFrequency: z.enum(['HOURLY', 'MONTHLY', 'ANNUALLY']),

  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: z.string().optional(),

  tags: z.array(z.string()).optional(),
});

type EmployeeFormValues = z.infer<typeof employeeSchema>;

const EmployeeCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const createMutation = useCreateEmployee();

  const { data: departmentsData } = useDepartments();
  const departments = departmentsData?.data ?? [];

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      dateOfBirth: '',
      gender: undefined,
      bio: '',
      type: 'FULL_TIME',
      departmentId: '',
      positionId: '',
      managerId: '',
      hireDate: new Date().toISOString().slice(0, 10),
      salary: 0,
      salaryFrequency: 'ANNUALLY',
      address: '',
      city: '',
      state: '',
      country: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      tags: [],
    },
  });

  const selectedDepartmentId = watch('departmentId');
  const { data: positionsData } = usePositions(
    selectedDepartmentId ? { departmentId: selectedDepartmentId } : undefined,
  );
  const positions = positionsData?.data ?? [];

  // Load employees for manager select
  const { data: employeesData } = useEmployees({ pageSize: 200, status: 'ACTIVE' });
  const allEmployees = employeesData?.data ?? [];

  // Reset position when department changes
  useEffect(() => {
    setValue('positionId', '');
  }, [selectedDepartmentId, setValue]);

  // Tag input state
  const [tagInput, setTagInput] = React.useState('');
  const tags = watch('tags') ?? [];

  const handleAddTag = () => {
    const trimmed = tagInput.trim();
    if (trimmed && !tags.includes(trimmed)) {
      setValue('tags', [...tags, trimmed]);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    setValue('tags', tags.filter((t) => t !== tag));
  };

  const onSubmit = (values: EmployeeFormValues) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { tags: _tags, bio: _bio, ...input } = values;
    createMutation.mutate(
      {
        ...input,
        phone: input.phone || undefined,
        dateOfBirth: input.dateOfBirth || undefined,
        gender: input.gender as Gender | undefined,
        managerId: input.managerId || undefined,
        address: input.address || undefined,
        city: input.city || undefined,
        state: input.state || undefined,
        country: input.country || undefined,
        emergencyContactName: input.emergencyContactName || undefined,
        emergencyContactPhone: input.emergencyContactPhone || undefined,
      },
      {
        onSuccess: () => {
          enqueueSnackbar('Employee created successfully!', { variant: 'success' });
          navigate('/employees');
        },
        onError: (err: unknown) => {
          const message = err instanceof Error ? err.message : 'Failed to create employee.';
          enqueueSnackbar(message, { variant: 'error' });
        },
      },
    );
  };

  return (
    <Box>
      <PageHeader
        title="Add New Employee"
        breadcrumbs={[{ label: 'Employees', href: '/employees' }, { label: 'Add New' }]}
      />

      <Box component="form" onSubmit={handleSubmit(onSubmit)}>
        <Grid container spacing={3}>
          {/* Personal Information */}
          <Grid size={12}>
            <Card variant="outlined">
              <CardHeader
                title="Personal Information"
                titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
              />
              <CardContent>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="firstName"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="First Name"
                          fullWidth
                          size="small"
                          required
                          error={!!errors.firstName}
                          helperText={errors.firstName?.message}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="lastName"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Last Name"
                          fullWidth
                          size="small"
                          required
                          error={!!errors.lastName}
                          helperText={errors.lastName?.message}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="email"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Email"
                          type="email"
                          fullWidth
                          size="small"
                          required
                          error={!!errors.email}
                          helperText={errors.email?.message}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="phone"
                      control={control}
                      render={({ field }) => (
                        <TextField {...field} label="Phone" fullWidth size="small" />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="dateOfBirth"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Date of Birth"
                          type="date"
                          fullWidth
                          size="small"
                          slotProps={{ inputLabel: { shrink: true } }}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="gender"
                      control={control}
                      render={({ field }) => (
                        <FormControl fullWidth size="small">
                          <InputLabel>Gender</InputLabel>
                          <Select {...field} label="Gender" value={field.value ?? ''}>
                            <MenuItem value="">Not specified</MenuItem>
                            <MenuItem value="MALE">Male</MenuItem>
                            <MenuItem value="FEMALE">Female</MenuItem>
                            <MenuItem value="NON_BINARY">Non-Binary</MenuItem>
                            <MenuItem value="PREFER_NOT_TO_SAY">Prefer Not to Say</MenuItem>
                          </Select>
                        </FormControl>
                      )}
                    />
                  </Grid>
                  <Grid size={12}>
                    <Controller
                      name="bio"
                      control={control}
                      render={({ field }) => (
                        <TextField {...field} label="Bio" fullWidth size="small" multiline rows={3} />
                      )}
                    />
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          </Grid>

          {/* Employment Information */}
          <Grid size={12}>
            <Card variant="outlined">
              <CardHeader
                title="Employment Details"
                titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
              />
              <CardContent>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="type"
                      control={control}
                      render={({ field }) => (
                        <FormControl fullWidth size="small" required error={!!errors.type}>
                          <InputLabel>Employee Type</InputLabel>
                          <Select {...field} label="Employee Type">
                            <MenuItem value="FULL_TIME">Full-Time</MenuItem>
                            <MenuItem value="PART_TIME">Part-Time</MenuItem>
                            <MenuItem value="CONTRACT">Contract</MenuItem>
                            <MenuItem value="INTERN">Intern</MenuItem>
                            <MenuItem value="VOLUNTEER">Volunteer</MenuItem>
                          </Select>
                          {errors.type && <FormHelperText>{errors.type.message}</FormHelperText>}
                        </FormControl>
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="departmentId"
                      control={control}
                      render={({ field }) => (
                        <FormControl fullWidth size="small" required error={!!errors.departmentId}>
                          <InputLabel>Department</InputLabel>
                          <Select {...field} label="Department">
                            {departments.map((d) => (
                              <MenuItem key={d.id} value={d.id}>
                                {d.name}
                              </MenuItem>
                            ))}
                          </Select>
                          {errors.departmentId && <FormHelperText>{errors.departmentId.message}</FormHelperText>}
                        </FormControl>
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="positionId"
                      control={control}
                      render={({ field }) => (
                        <FormControl fullWidth size="small" required error={!!errors.positionId} disabled={!selectedDepartmentId}>
                          <InputLabel>Position</InputLabel>
                          <Select {...field} label="Position">
                            {positions.map((p) => (
                              <MenuItem key={p.id} value={p.id}>
                                {p.title}
                              </MenuItem>
                            ))}
                          </Select>
                          {errors.positionId && <FormHelperText>{errors.positionId.message}</FormHelperText>}
                          {!selectedDepartmentId && (
                            <FormHelperText>Select a department first</FormHelperText>
                          )}
                        </FormControl>
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="managerId"
                      control={control}
                      render={({ field }) => (
                        <FormControl fullWidth size="small">
                          <InputLabel>Manager</InputLabel>
                          <Select {...field} label="Manager" value={field.value ?? ''}>
                            <MenuItem value="">None</MenuItem>
                            {allEmployees.map((emp) => (
                              <MenuItem key={emp.id} value={emp.id}>
                                {emp.firstName} {emp.lastName}
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="hireDate"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Hire Date"
                          type="date"
                          fullWidth
                          size="small"
                          required
                          error={!!errors.hireDate}
                          helperText={errors.hireDate?.message}
                          slotProps={{ inputLabel: { shrink: true } }}
                        />
                      )}
                    />
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          </Grid>

          {/* Compensation */}
          <Grid size={12}>
            <Card variant="outlined">
              <CardHeader
                title="Compensation"
                titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
              />
              <CardContent>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="salary"
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          label="Salary"
                          type="number"
                          fullWidth
                          size="small"
                          required
                          error={!!errors.salary}
                          helperText={errors.salary?.message}
                          slotProps={{
                            input: {
                              startAdornment: <InputAdornment position="start">$</InputAdornment>,
                            },
                          }}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="salaryFrequency"
                      control={control}
                      render={({ field }) => (
                        <FormControl fullWidth size="small" required>
                          <InputLabel>Frequency</InputLabel>
                          <Select {...field} label="Frequency">
                            <MenuItem value="HOURLY">Hourly</MenuItem>
                            <MenuItem value="MONTHLY">Monthly</MenuItem>
                            <MenuItem value="ANNUALLY">Annually</MenuItem>
                          </Select>
                        </FormControl>
                      )}
                    />
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          </Grid>

          {/* Contact / Address */}
          <Grid size={12}>
            <Card variant="outlined">
              <CardHeader
                title="Contact & Address"
                titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
              />
              <CardContent>
                <Grid container spacing={2}>
                  <Grid size={12}>
                    <Controller
                      name="address"
                      control={control}
                      render={({ field }) => (
                        <TextField {...field} label="Address" fullWidth size="small" />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <Controller
                      name="city"
                      control={control}
                      render={({ field }) => (
                        <TextField {...field} label="City" fullWidth size="small" />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <Controller
                      name="state"
                      control={control}
                      render={({ field }) => (
                        <TextField {...field} label="State" fullWidth size="small" />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <Controller
                      name="country"
                      control={control}
                      render={({ field }) => (
                        <TextField {...field} label="Country" fullWidth size="small" />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="emergencyContactName"
                      control={control}
                      render={({ field }) => (
                        <TextField {...field} label="Emergency Contact Name" fullWidth size="small" />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name="emergencyContactPhone"
                      control={control}
                      render={({ field }) => (
                        <TextField {...field} label="Emergency Contact Phone" fullWidth size="small" />
                      )}
                    />
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          </Grid>

          {/* Tags */}
          <Grid size={12}>
            <Card variant="outlined">
              <CardHeader
                title="Tags"
                titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
              />
              <CardContent>
                <Stack direction="row" spacing={1} sx={{ mb: 1 }} flexWrap="wrap" useFlexGap>
                  {tags.map((tag) => (
                    <Chip key={tag} label={tag} onDelete={() => handleRemoveTag(tag)} size="small" />
                  ))}
                </Stack>
                <Stack direction="row" spacing={1}>
                  <TextField
                    size="small"
                    placeholder="Add a tag..."
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    sx={{ minWidth: 200 }}
                  />
                  <Button variant="outlined" size="small" onClick={handleAddTag} disabled={!tagInput.trim()}>
                    Add
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Form Actions */}
        <Stack direction="row" spacing={2} justifyContent="flex-end" sx={{ mt: 3 }}>
          <Button variant="outlined" onClick={() => navigate('/employees')}>
            Cancel
          </Button>
          <Button
            variant="contained"
            type="submit"
            disabled={isSubmitting || createMutation.isPending}
          >
            {createMutation.isPending ? 'Creating...' : 'Create Employee'}
          </Button>
        </Stack>
      </Box>
    </Box>
  );
};

export default EmployeeCreatePage;
