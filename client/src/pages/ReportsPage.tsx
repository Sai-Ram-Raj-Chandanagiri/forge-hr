import React, { useState, useMemo } from 'react';
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Grid from '@mui/material/Grid2';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Alert from '@mui/material/Alert';
import Skeleton from '@mui/material/Skeleton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import Chip from '@mui/material/Chip';
import { format, subMonths, startOfYear, endOfYear } from 'date-fns';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/common/StatCard';
import {
  useHeadcountReport,
  useAttendanceReport,
  useLeaveSummaryReport,
  useTurnoverReport,
  useSkillsMatrixReport,
} from '../hooks/useReports';
import { useDepartments } from '../hooks/useDepartments';
import { formatPercent } from '../utils/format';
import { EMPLOYEE_TYPE_LABELS, SKILL_PROFICIENCY_LABELS } from '../utils/constants';
import type { EmployeeType } from '../types';

// Icons
import PeopleIcon from '@mui/icons-material/People';
import PersonIcon from '@mui/icons-material/Person';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';

// --- Chart colors ---
const CHART_COLORS = ['#1976d2', '#388e3c', '#f57c00', '#d32f2f', '#7b1fa2', '#0097a7', '#c2185b', '#455a64'];
const PIE_COLORS = ['#2196f3', '#4caf50', '#ff9800', '#f44336', '#9c27b0', '#00bcd4', '#e91e63', '#607d8b'];

// --- Tab Panel ---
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

// Helper for date strings
const toDateStr = (d: Date) => format(d, 'yyyy-MM-dd');

// =============================================================
// ReportsPage
// =============================================================
const ReportsPage: React.FC = () => {
  const [tab, setTab] = useState(0);

  // --- Shared filters ---
  const [departmentFilter, setDepartmentFilter] = useState('');
  const now = new Date();
  const currentYear = now.getFullYear();

  // Attendance filters
  const [attendanceStart, setAttendanceStart] = useState(toDateStr(subMonths(now, 6)));
  const [attendanceEnd, setAttendanceEnd] = useState(toDateStr(now));

  // Leave filters
  const [leaveYear, setLeaveYear] = useState(currentYear);

  // Turnover filters
  const [turnoverYear, setTurnoverYear] = useState(currentYear);

  // Skills filters
  const [skillCategory, setSkillCategory] = useState('');

  // --- Queries ---
  const departmentsQuery = useDepartments({ pageSize: 200 });
  const departments = departmentsQuery.data?.data ?? [];

  const headcountQuery = useHeadcountReport({ departmentId: departmentFilter || undefined });
  const attendanceQuery = useAttendanceReport({
    startDate: attendanceStart,
    endDate: attendanceEnd,
    departmentId: departmentFilter || undefined,
  });
  const leaveQuery = useLeaveSummaryReport({
    startDate: toDateStr(startOfYear(new Date(leaveYear, 0))),
    endDate: toDateStr(endOfYear(new Date(leaveYear, 0))),
    departmentId: departmentFilter || undefined,
  });
  const turnoverQuery = useTurnoverReport({
    year: turnoverYear,
    departmentId: departmentFilter || undefined,
  });
  const skillsQuery = useSkillsMatrixReport({
    departmentId: departmentFilter || undefined,
    category: skillCategory || undefined,
  });

  // --- Derived data ---
  const headcount = headcountQuery.data?.data;
  const attendance = attendanceQuery.data?.data;
  const leaveSummary = leaveQuery.data?.data;
  const turnover = turnoverQuery.data?.data;
  const skillsMatrix = skillsQuery.data?.data;

  // Department filter shared component
  const DepartmentFilter = (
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
        <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
      ))}
    </TextField>
  );

  // Collect skill categories
  const skillCategories = useMemo(() => {
    const cats = new Set<string>();
    (skillsMatrix?.skills ?? []).forEach((s) => cats.add(s.category));
    return Array.from(cats).sort();
  }, [skillsMatrix]);

  // Year options
  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - i);

  return (
    <Box>
      <PageHeader title="Reports" subtitle="Analytics and reporting dashboard" />

      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
        <Tab label="Headcount" />
        <Tab label="Attendance Rate" />
        <Tab label="Leave Summary" />
        <Tab label="Turnover" />
        <Tab label="Skills" />
      </Tabs>

      {/* ================= HEADCOUNT TAB ================= */}
      <TabPanel value={tab} index={0}>
        <Box sx={{ mb: 2 }}>{DepartmentFilter}</Box>

        {headcountQuery.isLoading && (
          <Grid container spacing={2}>
            {[1, 2, 3].map((k) => (
              <Grid size={{ xs: 12, sm: 4 }} key={k}>
                <Skeleton variant="rounded" height={100} />
              </Grid>
            ))}
          </Grid>
        )}

        {headcountQuery.isError && <Alert severity="error">Failed to load headcount report.</Alert>}

        {headcount && (
          <>
            {/* Summary Stats */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <StatCard title="Total Employees" value={headcount.total} icon={<PeopleIcon />} color="primary" />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <StatCard
                  title="Active"
                  value={headcount.byStatus.find((s) => s.status === 'ACTIVE')?.count ?? 0}
                  icon={<PersonIcon />}
                  color="success"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <StatCard
                  title="On Leave"
                  value={headcount.byStatus.find((s) => s.status === 'ON_LEAVE')?.count ?? 0}
                  icon={<EventBusyIcon />}
                  color="warning"
                />
              </Grid>
            </Grid>

            {/* Charts */}
            <Grid container spacing={3}>
              {/* Bar chart by department */}
              <Grid size={{ xs: 12, lg: 7 }}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                      Employees by Department
                    </Typography>
                    <ResponsiveContainer width="100%" height={320}>
                      <BarChart data={headcount.byDepartment} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="departmentName" tick={{ fontSize: 12 }} interval={0} angle={-30} textAnchor="end" height={80} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="count" name="Employees" fill="#1976d2" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </Grid>

              {/* Pie chart by type */}
              <Grid size={{ xs: 12, lg: 5 }}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                      Breakdown by Type
                    </Typography>
                    <ResponsiveContainer width="100%" height={320}>
                      <PieChart>
                        <Pie
                          data={headcount.byType.map((t) => ({
                            name: (EMPLOYEE_TYPE_LABELS[t.type as EmployeeType] || t.type),
                            value: t.count,
                          }))}
                          cx="50%"
                          cy="50%"
                          outerRadius={100}
                          fill="#8884d8"
                          dataKey="value"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        >
                          {headcount.byType.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </Grid>

              {/* Trend line */}
              {headcount.trend.length > 0 && (
                <Grid size={{ xs: 12 }}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                        Headcount Trend
                      </Typography>
                      <ResponsiveContainer width="100%" height={280}>
                        <LineChart data={headcount.trend} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                          <YAxis allowDecimals={false} />
                          <Tooltip />
                          <Line type="monotone" dataKey="count" name="Headcount" stroke="#1976d2" strokeWidth={2} dot={{ r: 4 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </Grid>
              )}
            </Grid>
          </>
        )}
      </TabPanel>

      {/* ================= ATTENDANCE RATE TAB ================= */}
      <TabPanel value={tab} index={1}>
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField
            label="Start Date"
            type="date"
            value={attendanceStart}
            onChange={(e) => setAttendanceStart(e.target.value)}
            size="small"
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="End Date"
            type="date"
            value={attendanceEnd}
            onChange={(e) => setAttendanceEnd(e.target.value)}
            size="small"
            slotProps={{ inputLabel: { shrink: true } }}
          />
          {DepartmentFilter}
        </Box>

        {attendanceQuery.isLoading && <Skeleton variant="rounded" height={350} />}
        {attendanceQuery.isError && <Alert severity="error">Failed to load attendance report.</Alert>}

        {attendance && (
          <>
            {/* Summary */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <StatCard
                  title="Average Attendance Rate"
                  value={formatPercent(attendance.averageRate)}
                  icon={<TrendingUpIcon />}
                  color="success"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <StatCard title="Period" value={attendance.period} icon={<PeopleIcon />} color="info" />
              </Grid>
            </Grid>

            {/* Line chart over time */}
            <Card variant="outlined" sx={{ mb: 3 }}>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                  Attendance Rate Over Time
                </Typography>
                <ResponsiveContainer width="100%" height={320}>
                  <LineChart data={attendance.byDay} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                    <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                    <Tooltip formatter={(value: number) => `${value.toFixed(1)}%`} />
                    <Legend />
                    <Line type="monotone" dataKey="rate" name="Attendance %" stroke="#388e3c" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Bar chart by department */}
            {attendance.byDepartment.length > 0 && (
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                    Attendance Rate by Department
                  </Typography>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={attendance.byDepartment} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="departmentName" tick={{ fontSize: 12 }} interval={0} angle={-30} textAnchor="end" height={80} />
                      <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                      <Tooltip formatter={(value: number) => `${value.toFixed(1)}%`} />
                      <Bar dataKey="rate" name="Rate %" fill="#4caf50" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </TabPanel>

      {/* ================= LEAVE SUMMARY TAB ================= */}
      <TabPanel value={tab} index={2}>
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField
            select
            label="Year"
            value={leaveYear}
            onChange={(e) => setLeaveYear(Number(e.target.value))}
            size="small"
            sx={{ minWidth: 120 }}
          >
            {yearOptions.map((y) => (
              <MenuItem key={y} value={y}>{y}</MenuItem>
            ))}
          </TextField>
          {DepartmentFilter}
        </Box>

        {leaveQuery.isLoading && <Skeleton variant="rounded" height={350} />}
        {leaveQuery.isError && <Alert severity="error">Failed to load leave summary.</Alert>}

        {leaveSummary && (
          <>
            {/* Summary */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid size={{ xs: 6, sm: 3 }}>
                <StatCard title="Total Requests" value={leaveSummary.totalRequests} icon={<PeopleIcon />} color="primary" />
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <StatCard title="Approved" value={leaveSummary.approved} icon={<PersonIcon />} color="success" />
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <StatCard title="Rejected" value={leaveSummary.rejected} icon={<EventBusyIcon />} color="error" />
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <StatCard title="Pending" value={leaveSummary.pending} icon={<TrendingUpIcon />} color="warning" />
              </Grid>
            </Grid>

            {/* Stacked bar by leave type */}
            {leaveSummary.byType.length > 0 && (
              <Card variant="outlined" sx={{ mb: 3 }}>
                <CardContent>
                  <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                    Leave Requests by Type
                  </Typography>
                  <ResponsiveContainer width="100%" height={320}>
                    <BarChart data={leaveSummary.byType} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="leaveTypeName" tick={{ fontSize: 12 }} interval={0} angle={-30} textAnchor="end" height={80} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="count" name="Requests" fill="#1976d2" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="totalDays" name="Total Days" fill="#f57c00" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            {/* By department table */}
            {leaveSummary.byDepartment.length > 0 && (
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                    Leave Requests by Department
                  </Typography>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 600 }}>Department</TableCell>
                          <TableCell sx={{ fontWeight: 600 }} align="right">Request Count</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {leaveSummary.byDepartment.map((row) => (
                          <TableRow key={row.departmentName}>
                            <TableCell>{row.departmentName}</TableCell>
                            <TableCell align="right">{row.count}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </TabPanel>

      {/* ================= TURNOVER TAB ================= */}
      <TabPanel value={tab} index={3}>
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField
            select
            label="Year"
            value={turnoverYear}
            onChange={(e) => setTurnoverYear(Number(e.target.value))}
            size="small"
            sx={{ minWidth: 120 }}
          >
            {yearOptions.map((y) => (
              <MenuItem key={y} value={y}>{y}</MenuItem>
            ))}
          </TextField>
          {DepartmentFilter}
        </Box>

        {turnoverQuery.isLoading && <Skeleton variant="rounded" height={350} />}
        {turnoverQuery.isError && <Alert severity="error">Failed to load turnover report.</Alert>}

        {turnover && (
          <>
            {/* Summary */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid size={{ xs: 6, sm: 3 }}>
                <StatCard
                  title="Turnover Rate"
                  value={formatPercent(turnover.rate)}
                  icon={<TrendingDownIcon />}
                  color={turnover.rate > 15 ? 'error' : 'success'}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <StatCard title="New Hires" value={turnover.hired} icon={<PersonIcon />} color="success" />
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <StatCard title="Terminations" value={turnover.terminated} icon={<EventBusyIcon />} color="error" />
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <StatCard
                  title="Net Change"
                  value={turnover.hired - turnover.terminated}
                  icon={turnover.hired >= turnover.terminated ? <TrendingUpIcon /> : <TrendingDownIcon />}
                  color={turnover.hired >= turnover.terminated ? 'success' : 'error'}
                />
              </Grid>
            </Grid>

            {/* Hires vs Terminations line chart */}
            {turnover.byMonth.length > 0 && (
              <Card variant="outlined" sx={{ mb: 3 }}>
                <CardContent>
                  <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                    Hires vs Terminations by Month
                  </Typography>
                  <ResponsiveContainer width="100%" height={320}>
                    <LineChart data={turnover.byMonth} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="hired" name="Hires" stroke="#388e3c" strokeWidth={2} dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="terminated" name="Terminations" stroke="#d32f2f" strokeWidth={2} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            {/* Department breakdown table */}
            {turnover.byDepartment.length > 0 && (
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                    Turnover by Department
                  </Typography>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 600 }}>Department</TableCell>
                          <TableCell sx={{ fontWeight: 600 }} align="right">Turnover Rate</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {turnover.byDepartment.map((row) => (
                          <TableRow key={row.departmentName}>
                            <TableCell>{row.departmentName}</TableCell>
                            <TableCell align="right">
                              <Chip
                                label={formatPercent(row.rate)}
                                size="small"
                                color={row.rate > 20 ? 'error' : row.rate > 10 ? 'warning' : 'success'}
                                variant="filled"
                              />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </TabPanel>

      {/* ================= SKILLS TAB ================= */}
      <TabPanel value={tab} index={4}>
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          {DepartmentFilter}
          <TextField
            select
            label="Category"
            value={skillCategory}
            onChange={(e) => setSkillCategory(e.target.value)}
            size="small"
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All Categories</MenuItem>
            {skillCategories.map((c) => (
              <MenuItem key={c} value={c}>{c}</MenuItem>
            ))}
          </TextField>
        </Box>

        {skillsQuery.isLoading && <Skeleton variant="rounded" height={350} />}
        {skillsQuery.isError && <Alert severity="error">Failed to load skills report.</Alert>}

        {skillsMatrix && skillsMatrix.skills.length > 0 && (
          <>
            {/* Horizontal bar chart: top skills by employee count */}
            <Card variant="outlined" sx={{ mb: 3 }}>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                  Top Skills by Employee Count
                </Typography>
                <ResponsiveContainer width="100%" height={Math.max(300, skillsMatrix.skills.length * 35)}>
                  <BarChart
                    data={[...skillsMatrix.skills].sort((a, b) => b.totalEmployees - a.totalEmployees).slice(0, 20)}
                    layout="vertical"
                    margin={{ top: 5, right: 20, bottom: 5, left: 120 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" allowDecimals={false} />
                    <YAxis type="category" dataKey="skillName" tick={{ fontSize: 12 }} width={110} />
                    <Tooltip />
                    <Bar dataKey="totalEmployees" name="Employees" fill="#1976d2" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Skills detail table */}
            <Card variant="outlined">
              <CardContent>
                <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                  Skills Detail
                </Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 600 }}>Skill</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Category</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="center">Total</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="center">Beginner</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="center">Intermediate</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="center">Advanced</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="center">Expert</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {skillsMatrix.skills.map((skill) => {
                        const getCount = (p: string) =>
                          skill.proficiencyBreakdown.find((b) => b.proficiency === p)?.count ?? 0;
                        return (
                          <TableRow key={skill.skillName}>
                            <TableCell>{skill.skillName}</TableCell>
                            <TableCell>
                              <Chip label={skill.category} size="small" variant="outlined" />
                            </TableCell>
                            <TableCell align="center">
                              <Typography fontWeight={600}>{skill.totalEmployees}</Typography>
                            </TableCell>
                            <TableCell align="center">{getCount('BEGINNER')}</TableCell>
                            <TableCell align="center">{getCount('INTERMEDIATE')}</TableCell>
                            <TableCell align="center">{getCount('ADVANCED')}</TableCell>
                            <TableCell align="center">{getCount('EXPERT')}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          </>
        )}

        {skillsMatrix && skillsMatrix.skills.length === 0 && !skillsQuery.isLoading && (
          <Alert severity="info">No skills data found.</Alert>
        )}
      </TabPanel>
    </Box>
  );
};

export default ReportsPage;
