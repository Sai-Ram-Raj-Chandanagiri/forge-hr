import React, { useState, useEffect } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid2';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Alert from '@mui/material/Alert';
import Chip from '@mui/material/Chip';
import Skeleton from '@mui/material/Skeleton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import ListItemSecondaryAction from '@mui/material/ListItemSecondaryAction';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import SettingsIcon from '@mui/icons-material/Settings';
import LinkIcon from '@mui/icons-material/Link';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import ArticleIcon from '@mui/icons-material/Article';
import SchoolIcon from '@mui/icons-material/School';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import PageHeader from '../components/common/PageHeader';
import api from '../api/client';
import type { ApiResponse, LeaveType } from '../types';

// =============================================================
// Health check hook
// =============================================================
const useHealthCheck = () =>
  useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      const res = await api.get<{
        status: string;
        version?: string;
        uptime?: number;
        database?: string;
      }>('/health');
      return res.data;
    },
    refetchInterval: 30000,
    retry: 1,
  });

// =============================================================
// Leave types hook (inline, lightweight)
// =============================================================
const useLeaveTypes = () =>
  useQuery({
    queryKey: ['leave-types'],
    queryFn: () => api.get<ApiResponse<LeaveType[]>>('/leaves/types').then((r) => r.data),
  });

// =============================================================
// SettingsPage
// =============================================================
const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const healthQuery = useHealthCheck();
  const leaveTypesQuery = useLeaveTypes();

  const health = healthQuery.data;
  const leaveTypes = leaveTypesQuery.data?.data ?? [];

  // Format uptime
  const formatUptime = (seconds?: number): string => {
    if (!seconds) return 'N/A';
    const d = Math.floor(seconds / 86400);
    const h = Math.floor((seconds % 86400) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const parts: string[] = [];
    if (d > 0) parts.push(`${d}d`);
    if (h > 0) parts.push(`${h}h`);
    parts.push(`${m}m`);
    return parts.join(' ');
  };

  return (
    <Box>
      <PageHeader title="Settings" subtitle="Module configuration and system information" />

      <Grid container spacing={3}>
        {/* ================= Leave Configuration ================= */}
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card variant="outlined">
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ArticleIcon color="primary" />
                  <Typography variant="h6" fontWeight={600}>
                    Leave Configuration
                  </Typography>
                </Box>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<LinkIcon />}
                  onClick={() => navigate('/leaves')}
                >
                  Manage Leave Types
                </Button>
              </Box>

              {leaveTypesQuery.isLoading && (
                <Box>
                  {[1, 2, 3].map((k) => (
                    <Skeleton key={k} height={48} sx={{ mb: 0.5 }} />
                  ))}
                </Box>
              )}

              {leaveTypesQuery.isError && (
                <Alert severity="error" sx={{ mt: 1 }}>
                  Failed to load leave types.
                </Alert>
              )}

              {!leaveTypesQuery.isLoading && leaveTypes.length > 0 && (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="center">Default Days</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="center">Paid</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="center">Carry Forward</TableCell>
                        <TableCell sx={{ fontWeight: 600 }} align="center">Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {leaveTypes.map((lt) => (
                        <TableRow key={lt.id}>
                          <TableCell>
                            <Typography variant="body2" fontWeight={500}>{lt.name}</Typography>
                            <Typography variant="caption" color="text.secondary">{lt.code}</Typography>
                          </TableCell>
                          <TableCell align="center">{lt.defaultDays}</TableCell>
                          <TableCell align="center">
                            <Chip
                              label={lt.isPaid ? 'Paid' : 'Unpaid'}
                              size="small"
                              color={lt.isPaid ? 'success' : 'default'}
                              variant="filled"
                            />
                          </TableCell>
                          <TableCell align="center">
                            {lt.isCarryForward ? (
                              <Chip
                                label={lt.maxCarryForwardDays ? `Max ${lt.maxCarryForwardDays}d` : 'Yes'}
                                size="small"
                                color="info"
                                variant="filled"
                              />
                            ) : (
                              <Chip label="No" size="small" color="default" variant="outlined" />
                            )}
                          </TableCell>
                          <TableCell align="center">
                            <Chip
                              label={lt.isActive ? 'Active' : 'Inactive'}
                              size="small"
                              color={lt.isActive ? 'success' : 'default'}
                              variant="filled"
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              {!leaveTypesQuery.isLoading && leaveTypes.length === 0 && !leaveTypesQuery.isError && (
                <Alert severity="info">No leave types configured yet.</Alert>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* ================= Business Rules ================= */}
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card variant="outlined">
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                <SettingsIcon color="primary" />
                <Typography variant="h6" fontWeight={600}>
                  Business Rules
                </Typography>
              </Box>

              <Alert severity="info" icon={<InfoOutlinedIcon />} sx={{ mb: 2 }}>
                These settings are configured via environment variables on the server. Values shown are current defaults.
              </Alert>

              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Late Threshold (minutes)"
                    value={15}
                    fullWidth
                    size="small"
                    slotProps={{ input: { readOnly: true } }}
                    helperText="LATE_THRESHOLD_MINUTES"
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Overtime Threshold (hours)"
                    value={8}
                    fullWidth
                    size="small"
                    slotProps={{ input: { readOnly: true } }}
                    helperText="OVERTIME_THRESHOLD_HOURS"
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Max Carry Forward Days"
                    value={5}
                    fullWidth
                    size="small"
                    slotProps={{ input: { readOnly: true } }}
                    helperText="MAX_CARRY_FORWARD_DAYS"
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Default Work Start Time"
                    value="09:00"
                    fullWidth
                    size="small"
                    slotProps={{ input: { readOnly: true } }}
                    helperText="DEFAULT_WORK_START"
                  />
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* ================= Onboarding Templates ================= */}
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card variant="outlined">
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <SchoolIcon color="primary" />
                  <Typography variant="h6" fontWeight={600}>
                    Onboarding Templates
                  </Typography>
                </Box>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<LinkIcon />}
                  onClick={() => navigate('/onboarding')}
                >
                  Manage Templates
                </Button>
              </Box>
              <Typography variant="body2" color="text.secondary">
                Create and manage onboarding templates with task checklists for new employees. Navigate to the Onboarding page to configure templates and assign them to employees.
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* ================= System Info ================= */}
        <Grid size={{ xs: 12, lg: 6 }}>
          <Card variant="outlined">
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                <InfoOutlinedIcon color="primary" />
                <Typography variant="h6" fontWeight={600}>
                  System Info
                </Typography>
              </Box>

              {healthQuery.isLoading && (
                <Box>
                  {[1, 2, 3, 4].map((k) => (
                    <Skeleton key={k} height={40} sx={{ mb: 0.5 }} />
                  ))}
                </Box>
              )}

              {healthQuery.isError && (
                <Alert severity="error">
                  Unable to reach the API server. Check that the backend is running.
                </Alert>
              )}

              {health && (
                <List disablePadding>
                  <ListItem divider sx={{ px: 0 }}>
                    <ListItemText
                      primary="Module Version"
                      primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                    />
                    <ListItemSecondaryAction>
                      <Chip label={health.version ?? '1.0.0'} size="small" variant="outlined" />
                    </ListItemSecondaryAction>
                  </ListItem>

                  <ListItem divider sx={{ px: 0 }}>
                    <ListItemText
                      primary="API Base URL"
                      primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                    />
                    <ListItemSecondaryAction>
                      <Typography variant="body2" fontFamily="monospace" fontSize={13}>
                        /api/v1
                      </Typography>
                    </ListItemSecondaryAction>
                  </ListItem>

                  <ListItem divider sx={{ px: 0 }}>
                    <ListItemText
                      primary="Database Status"
                      primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                    />
                    <ListItemSecondaryAction>
                      {(health.database === 'connected' || health.status === 'ok') ? (
                        <Chip
                          icon={<CheckCircleIcon />}
                          label="Connected"
                          size="small"
                          color="success"
                          variant="filled"
                        />
                      ) : (
                        <Chip
                          icon={<ErrorIcon />}
                          label={health.database ?? 'Unknown'}
                          size="small"
                          color="error"
                          variant="filled"
                        />
                      )}
                    </ListItemSecondaryAction>
                  </ListItem>

                  <ListItem sx={{ px: 0 }}>
                    <ListItemText
                      primary="Uptime"
                      primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                    />
                    <ListItemSecondaryAction>
                      <Typography variant="body2" fontWeight={500}>
                        {formatUptime(health.uptime)}
                      </Typography>
                    </ListItemSecondaryAction>
                  </ListItem>
                </List>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default SettingsPage;
