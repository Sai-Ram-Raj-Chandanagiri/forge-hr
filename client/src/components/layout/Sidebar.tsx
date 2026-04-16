import { useLocation, useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import DashboardIcon from '@mui/icons-material/Dashboard';
import PeopleIcon from '@mui/icons-material/People';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import WorkIcon from '@mui/icons-material/Work';
import ScheduleIcon from '@mui/icons-material/Schedule';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import BeachAccessIcon from '@mui/icons-material/BeachAccess';
import AssignmentIcon from '@mui/icons-material/Assignment';
import SchoolIcon from '@mui/icons-material/School';
import BarChartIcon from '@mui/icons-material/BarChart';
import SettingsIcon from '@mui/icons-material/Settings';

interface NavItem {
  label: string;
  icon: React.ReactNode;
  path: string;
}

const mainNavItems: NavItem[] = [
  { label: 'Dashboard', icon: <DashboardIcon />, path: '/' },
  { label: 'Employees', icon: <PeopleIcon />, path: '/employees' },
  { label: 'Departments', icon: <AccountTreeIcon />, path: '/departments' },
  { label: 'Positions', icon: <WorkIcon />, path: '/positions' },
];

const managementNavItems: NavItem[] = [
  { label: 'Shifts', icon: <ScheduleIcon />, path: '/shifts' },
  { label: 'Attendance', icon: <AccessTimeIcon />, path: '/attendance' },
  { label: 'Leave Management', icon: <BeachAccessIcon />, path: '/leaves' },
  { label: 'Onboarding', icon: <AssignmentIcon />, path: '/onboarding' },
];

const insightsNavItems: NavItem[] = [
  { label: 'Skills', icon: <SchoolIcon />, path: '/skills' },
  { label: 'Reports', icon: <BarChartIcon />, path: '/reports' },
  { label: 'Settings', icon: <SettingsIcon />, path: '/settings' },
];

const Sidebar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path: string): boolean => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const renderNavItems = (items: NavItem[]) =>
    items.map((item) => (
      <ListItemButton
        key={item.path}
        selected={isActive(item.path)}
        onClick={() => navigate(item.path)}
        sx={{
          mx: 1,
          borderRadius: 1,
          mb: 0.5,
          '&.Mui-selected': {
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            '&:hover': { bgcolor: 'primary.dark' },
            '& .MuiListItemIcon-root': { color: 'primary.contrastText' },
          },
        }}
      >
        <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
        <ListItemText
          primary={item.label}
          primaryTypographyProps={{ fontSize: '0.875rem', fontWeight: isActive(item.path) ? 600 : 400 }}
        />
      </ListItemButton>
    ));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Logo / Title */}
      <Box sx={{ px: 2, py: 2.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 1.5,
            bgcolor: 'primary.main',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'primary.contrastText',
            fontWeight: 700,
            fontSize: '0.875rem',
          }}
        >
          HR
        </Box>
        <Box>
          <Typography variant="subtitle1" fontWeight={700} lineHeight={1.2}>
            FORGE HR
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Human Resources
          </Typography>
        </Box>
      </Box>

      <Divider />

      {/* Main Navigation */}
      <List sx={{ pt: 1, pb: 0 }}>{renderNavItems(mainNavItems)}</List>

      <Divider sx={{ mx: 2, my: 1 }} />

      {/* Management */}
      <Typography variant="overline" sx={{ px: 3, pt: 1, color: 'text.secondary', fontSize: '0.65rem' }}>
        Management
      </Typography>
      <List sx={{ pt: 0, pb: 0 }}>{renderNavItems(managementNavItems)}</List>

      <Divider sx={{ mx: 2, my: 1 }} />

      {/* Insights & Config */}
      <Typography variant="overline" sx={{ px: 3, pt: 1, color: 'text.secondary', fontSize: '0.65rem' }}>
        Insights & Config
      </Typography>
      <List sx={{ pt: 0, pb: 0 }}>{renderNavItems(insightsNavItems)}</List>

      {/* Spacer */}
      <Box sx={{ flex: 1 }} />

      {/* Version */}
      <Divider />
      <Box sx={{ px: 2, py: 1.5 }}>
        <Typography variant="caption" color="text.disabled">
          FORGE HR v1.0.0
        </Typography>
      </Box>
    </Box>
  );
};

export default Sidebar;
