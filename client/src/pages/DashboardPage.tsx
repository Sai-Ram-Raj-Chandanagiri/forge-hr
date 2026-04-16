import React from 'react';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid2';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemAvatar from '@mui/material/ListItemAvatar';
import ListItemText from '@mui/material/ListItemText';
import Skeleton from '@mui/material/Skeleton';
import Alert from '@mui/material/Alert';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import PeopleIcon from '@mui/icons-material/People';
import LoginIcon from '@mui/icons-material/Login';
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import ScheduleIcon from '@mui/icons-material/Schedule';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import InfoIcon from '@mui/icons-material/Info';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/common/StatCard';
import { useDashboardOverview } from '../hooks/useDashboard';
import { formatDate, formatDateTime, getInitials } from '../utils/format';

const ATTENDANCE_COLORS: Record<string, string> = {
  present: '#4caf50',
  absent: '#f44336',
  late: '#ff9800',
  onLeave: '#9c27b0',
};

const ACTION_ICONS: Record<string, React.ReactNode> = {
  CREATE: <PersonAddIcon fontSize="small" color="success" />,
  UPDATE: <EditIcon fontSize="small" color="info" />,
  DELETE: <DeleteIcon fontSize="small" color="error" />,
  APPROVE: <CheckCircleIcon fontSize="small" color="success" />,
  REJECT: <WarningAmberIcon fontSize="small" color="warning" />,
};

function DashboardSkeleton() {
  return (
    <Box>
      <Grid container spacing={3}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={i}>
            <StatCard title="" value="" icon={<PeopleIcon />} loading />
          </Grid>
        ))}
      </Grid>
      <Grid container spacing={3} sx={{ mt: 1 }}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Card variant="outlined">
            <CardContent>
              <Skeleton variant="rectangular" height={300} />
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card variant="outlined">
            <CardContent>
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} height={48} sx={{ mb: 1 }} />
              ))}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}

const DashboardPage: React.FC = () => {
  const { data, isLoading, error } = useDashboardOverview();
  const overview = data?.data;

  if (error) {
    return (
      <Box>
        <PageHeader title="Dashboard" subtitle="HR overview at a glance" />
        <Alert severity="error" sx={{ mt: 2 }}>
          Failed to load dashboard data. Please try again later.
        </Alert>
      </Box>
    );
  }

  const attendanceChartData = overview
    ? [
        { name: 'Present', value: overview.attendanceToday.present, color: ATTENDANCE_COLORS['present']! },
        { name: 'Absent', value: overview.attendanceToday.absent, color: ATTENDANCE_COLORS['absent']! },
        { name: 'Late', value: overview.attendanceToday.late, color: ATTENDANCE_COLORS['late']! },
        { name: 'On Leave', value: overview.attendanceToday.onLeave, color: ATTENDANCE_COLORS['onLeave']! },
      ].filter((d) => d.value > 0)
    : [];

  return (
    <Box>
      <PageHeader title="Dashboard" subtitle="HR overview at a glance" />

      {isLoading || !overview ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* Top Row - Stat Cards */}
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard
                title="Total Employees"
                value={overview.totalEmployees}
                icon={<PeopleIcon />}
                color="primary"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard
                title="Checked In Today"
                value={overview.attendanceToday.present}
                icon={<LoginIcon />}
                color="success"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard
                title="Pending Leave Requests"
                value={overview.pendingLeaveRequests}
                icon={<PendingActionsIcon />}
                color="warning"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard
                title="New Hires This Month"
                value={overview.newHiresThisMonth}
                icon={<ScheduleIcon />}
                color="info"
              />
            </Grid>
          </Grid>

          {/* Middle Row - Attendance Chart + Recent Activity */}
          <Grid container spacing={3} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12, md: 8 }}>
              <Card variant="outlined" sx={{ height: '100%' }}>
                <CardHeader
                  title="Today's Attendance"
                  titleTypographyProps={{ variant: 'h6', fontWeight: 600 }}
                  subheader={`${overview.attendanceToday.total} employees tracked | ${overview.attendanceToday.rate.toFixed(1)}% attendance rate`}
                />
                <CardContent>
                  {attendanceChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={attendanceChartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={70}
                          outerRadius={120}
                          paddingAngle={3}
                          dataKey="value"
                          nameKey="name"
                          label={({ name, value }) => `${name}: ${value}`}
                        >
                          {attendanceChartData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
                      <Typography color="text.secondary">No attendance data for today.</Typography>
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              <Card variant="outlined" sx={{ height: '100%' }}>
                <CardHeader
                  title="Recent Activity"
                  titleTypographyProps={{ variant: 'h6', fontWeight: 600 }}
                />
                <CardContent sx={{ pt: 0, maxHeight: 380, overflowY: 'auto' }}>
                  {overview.recentActivity.length === 0 ? (
                    <Typography color="text.secondary" variant="body2">
                      No recent activity.
                    </Typography>
                  ) : (
                    <List disablePadding>
                      {overview.recentActivity.slice(0, 10).map((activity, idx) => (
                        <React.Fragment key={activity.id}>
                          {idx > 0 && <Divider component="li" />}
                          <ListItem alignItems="flex-start" disablePadding sx={{ py: 1 }}>
                            <ListItemAvatar sx={{ minWidth: 36 }}>
                              {(ACTION_ICONS[activity.action] || <InfoIcon fontSize="small" color="action" />)}
                            </ListItemAvatar>
                            <ListItemText
                              primary={
                                <Typography variant="body2" fontWeight={500}>
                                  {activity.action.replace(/_/g, ' ')} {activity.entity.toLowerCase()}
                                </Typography>
                              }
                              secondary={
                                <Typography variant="caption" color="text.secondary">
                                  {formatDateTime(activity.createdAt)}
                                </Typography>
                              }
                            />
                          </ListItem>
                        </React.Fragment>
                      ))}
                    </List>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Bottom Row - Department Distribution + Upcoming Birthdays */}
          <Grid container spacing={3} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Card variant="outlined">
                <CardHeader
                  title="Department Distribution"
                  titleTypographyProps={{ variant: 'h6', fontWeight: 600 }}
                />
                <CardContent sx={{ pt: 0 }}>
                  {overview.departmentDistribution.length === 0 ? (
                    <Typography color="text.secondary" variant="body2">
                      No department data available.
                    </Typography>
                  ) : (
                    <List disablePadding>
                      {overview.departmentDistribution.map((dept, idx) => (
                        <React.Fragment key={dept.departmentId}>
                          {idx > 0 && <Divider component="li" />}
                          <ListItem disablePadding sx={{ py: 1.5 }}>
                            <ListItemAvatar>
                              <Avatar sx={{ bgcolor: 'primary.main', width: 40, height: 40, fontSize: 14 }}>
                                {dept.departmentName.substring(0, 2).toUpperCase()}
                              </Avatar>
                            </ListItemAvatar>
                            <ListItemText
                              primary={dept.departmentName}
                              primaryTypographyProps={{ fontWeight: 500 }}
                            />
                            <Chip
                              label={`${dept.count} employees`}
                              size="small"
                              variant="outlined"
                              color="primary"
                            />
                          </ListItem>
                        </React.Fragment>
                      ))}
                    </List>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <Card variant="outlined">
                <CardHeader
                  title="Upcoming Birthdays"
                  titleTypographyProps={{ variant: 'h6', fontWeight: 600 }}
                />
                <CardContent sx={{ pt: 0 }}>
                  {overview.upcomingBirthdays.length === 0 ? (
                    <Typography color="text.secondary" variant="body2">
                      No upcoming birthdays.
                    </Typography>
                  ) : (
                    <List disablePadding>
                      {overview.upcomingBirthdays.slice(0, 8).map((entry, idx) => (
                        <React.Fragment key={entry.employeeId}>
                          {idx > 0 && <Divider component="li" />}
                          <ListItem disablePadding sx={{ py: 1 }}>
                            <ListItemAvatar>
                              <Avatar
                                src={entry.avatarUrl || undefined}
                                sx={{ bgcolor: 'secondary.main', width: 36, height: 36, fontSize: 14 }}
                              >
                                {getInitials(entry.firstName, entry.lastName)}
                              </Avatar>
                            </ListItemAvatar>
                            <ListItemText
                              primary={`${entry.firstName} ${entry.lastName}`}
                              secondary={formatDate(entry.dateOfBirth)}
                              primaryTypographyProps={{ fontWeight: 500, variant: 'body2' }}
                            />
                          </ListItem>
                        </React.Fragment>
                      ))}
                    </List>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </>
      )}
    </Box>
  );
};

export default DashboardPage;
