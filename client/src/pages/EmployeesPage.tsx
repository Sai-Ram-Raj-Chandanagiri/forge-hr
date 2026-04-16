import React, { useState, useCallback } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Avatar from '@mui/material/Avatar';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import { useNavigate } from 'react-router-dom';

import PageHeader from '../components/common/PageHeader';
import DataTable from '../components/common/DataTable';
import type { DataTableColumn } from '../components/common/DataTable';
import SearchInput from '../components/common/SearchInput';
import StatusChip from '../components/common/StatusChip';
import { useEmployees, useExportEmployees } from '../hooks/useEmployees';
import { useDepartments } from '../hooks/useDepartments';
import { formatDate, getInitials } from '../utils/format';
import { EMPLOYEE_TYPE_LABELS, DEFAULT_PAGE_SIZE } from '../utils/constants';
import type { Employee, EmployeeType, EmployeeStatus } from '../types';

const EMPLOYEE_TYPE_OPTIONS: { value: EmployeeType; label: string }[] = [
  { value: 'FULL_TIME', label: 'Full-Time' },
  { value: 'PART_TIME', label: 'Part-Time' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'INTERN', label: 'Intern' },
  { value: 'VOLUNTEER', label: 'Volunteer' },
];

const EMPLOYEE_STATUS_OPTIONS: { value: EmployeeStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'ON_LEAVE', label: 'On Leave' },
  { value: 'TERMINATED', label: 'Terminated' },
  { value: 'SUSPENDED', label: 'Suspended' },
];

const EmployeesPage: React.FC = () => {
  const navigate = useNavigate();

  // Filter state
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState<string>('');
  const [type, setType] = useState<EmployeeType | ''>('');
  const [status, setStatus] = useState<EmployeeStatus | ''>('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [sortBy, setSortBy] = useState<string>('lastName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const queryParams = {
    page: page + 1,
    pageSize,
    search: search || undefined,
    sortBy,
    sortOrder,
    departmentId: departmentId || undefined,
    type: type || undefined,
    status: status || undefined,
  };

  const { data, isLoading } = useEmployees(queryParams);
  const { data: departmentsData } = useDepartments();
  const exportMutation = useExportEmployees();

  const employees = data?.data ?? [];
  const total = data?.meta?.total ?? 0;
  const departments = departmentsData?.data ?? [];

  const handleSort = useCallback(
    (columnId: string) => {
      if (sortBy === columnId) {
        setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortBy(columnId);
        setSortOrder('asc');
      }
      setPage(0);
    },
    [sortBy],
  );

  const handleExport = useCallback(() => {
    exportMutation.mutate(
      {
        departmentId: departmentId || undefined,
        status: status || undefined,
      },
      {
        onSuccess: (blob) => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `employees-${new Date().toISOString().slice(0, 10)}.csv`;
          a.click();
          URL.revokeObjectURL(url);
        },
      },
    );
  }, [exportMutation, departmentId, status]);

  const columns: DataTableColumn<Employee>[] = [
    {
      id: 'name',
      label: 'Name',
      sortable: true,
      render: (row) => (
        <Stack
          direction="row"
          alignItems="center"
          spacing={1.5}
          sx={{ cursor: 'pointer' }}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/employees/${row.id}`);
          }}
        >
          <Avatar
            src={row.avatarUrl || undefined}
            sx={{ width: 32, height: 32, fontSize: 13, bgcolor: 'primary.main' }}
          >
            {getInitials(row.firstName, row.lastName)}
          </Avatar>
          <Typography variant="body2" fontWeight={600} color="primary">
            {row.firstName} {row.lastName}
          </Typography>
        </Stack>
      ),
    },
    {
      id: 'employeeNumber',
      label: 'Employee ID',
      render: (row) => (
        <Typography variant="body2" fontFamily="monospace">
          {row.employeeNumber}
        </Typography>
      ),
    },
    {
      id: 'department',
      label: 'Department',
      sortable: true,
      render: (row) => row.department?.name ?? '-',
    },
    {
      id: 'position',
      label: 'Position',
      render: (row) => row.position?.title ?? '-',
    },
    {
      id: 'type',
      label: 'Type',
      render: (row) => (
        <Chip
          label={(EMPLOYEE_TYPE_LABELS[row.type] || row.type)}
          size="small"
          variant="outlined"
        />
      ),
    },
    {
      id: 'status',
      label: 'Status',
      render: (row) => <StatusChip status={row.status} />,
    },
    {
      id: 'hireDate',
      label: 'Hire Date',
      sortable: true,
      render: (row) => formatDate(row.hireDate),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Employees"
        action={
          <Stack direction="row" spacing={1}>
            <Tooltip title="Export CSV">
              <Button
                variant="outlined"
                startIcon={<FileDownloadIcon />}
                onClick={handleExport}
                disabled={exportMutation.isPending}
                size="small"
              >
                Export
              </Button>
            </Tooltip>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => navigate('/employees/new')}
            >
              Add Employee
            </Button>
          </Stack>
        }
      />

      {/* Filter Row */}
      <Stack direction="row" spacing={2} sx={{ mb: 3 }} flexWrap="wrap" useFlexGap>
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(0);
          }}
          placeholder="Search employees..."
        />

        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>Department</InputLabel>
          <Select
            value={departmentId}
            label="Department"
            onChange={(e) => {
              setDepartmentId(e.target.value);
              setPage(0);
            }}
          >
            <MenuItem value="">All Departments</MenuItem>
            {departments.map((dept) => (
              <MenuItem key={dept.id} value={dept.id}>
                {dept.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Type</InputLabel>
          <Select
            value={type}
            label="Type"
            onChange={(e) => {
              setType(e.target.value as EmployeeType | '');
              setPage(0);
            }}
          >
            <MenuItem value="">All Types</MenuItem>
            {EMPLOYEE_TYPE_OPTIONS.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Status</InputLabel>
          <Select
            value={status}
            label="Status"
            onChange={(e) => {
              setStatus(e.target.value as EmployeeStatus | '');
              setPage(0);
            }}
          >
            <MenuItem value="">All Statuses</MenuItem>
            {EMPLOYEE_STATUS_OPTIONS.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Stack>

      {/* Data Table */}
      <DataTable<Employee>
        columns={columns}
        data={employees}
        loading={isLoading}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        onSort={handleSort}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onRowClick={(row) => navigate(`/employees/${row.id}`)}
        emptyMessage="No employees found"
      />
    </Box>
  );
};

export default EmployeesPage;
