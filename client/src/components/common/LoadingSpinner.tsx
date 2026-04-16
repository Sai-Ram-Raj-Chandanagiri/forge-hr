import React from 'react';
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import CircularProgress from '@mui/material/CircularProgress';
import Grid from '@mui/material/Grid2';

interface LoadingSpinnerProps {
  variant?: 'table' | 'card' | 'detail' | 'page';
}

const TableSkeleton: React.FC = () => (
  <Box>
    {/* Header row */}
    <Box sx={{ display: 'flex', gap: 2, mb: 1, px: 2, py: 1 }}>
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} width="25%" height={24} />
      ))}
    </Box>
    {/* Data rows */}
    {Array.from({ length: 5 }).map((_, rowIdx) => (
      <Box key={rowIdx} sx={{ display: 'flex', gap: 2, px: 2, py: 1.5, borderTop: 1, borderColor: 'divider' }}>
        {Array.from({ length: 4 }).map((_, colIdx) => (
          <Skeleton key={colIdx} width="25%" height={20} />
        ))}
      </Box>
    ))}
  </Box>
);

const CardSkeleton: React.FC = () => (
  <Grid container spacing={2}>
    {Array.from({ length: 4 }).map((_, i) => (
      <Grid size={{ xs: 12, sm: 6, md: 3 }} key={i}>
        <Skeleton variant="rounded" height={140} />
      </Grid>
    ))}
  </Grid>
);

const DetailSkeleton: React.FC = () => (
  <Box>
    <Skeleton width={200} height={32} sx={{ mb: 1 }} />
    <Skeleton width={300} height={20} sx={{ mb: 3 }} />
    <Grid container spacing={3}>
      <Grid size={{ xs: 12, md: 4 }}>
        <Skeleton variant="rounded" height={200} />
      </Grid>
      <Grid size={{ xs: 12, md: 8 }}>
        <Skeleton width="60%" height={24} sx={{ mb: 2 }} />
        <Skeleton width="80%" height={20} sx={{ mb: 1 }} />
        <Skeleton width="70%" height={20} sx={{ mb: 1 }} />
        <Skeleton width="50%" height={20} sx={{ mb: 1 }} />
        <Skeleton width="90%" height={20} sx={{ mb: 2 }} />
        <Skeleton width="40%" height={20} />
      </Grid>
    </Grid>
  </Box>
);

const PageSkeleton: React.FC = () => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '60vh',
    }}
  >
    <CircularProgress size={48} />
  </Box>
);

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ variant = 'page' }) => {
  switch (variant) {
    case 'table':
      return <TableSkeleton />;
    case 'card':
      return <CardSkeleton />;
    case 'detail':
      return <DetailSkeleton />;
    case 'page':
    default:
      return <PageSkeleton />;
  }
};

export default LoadingSpinner;
