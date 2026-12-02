import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CircularProgress,
  InputAdornment,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { api } from '../api';
import type { School } from '../types';
import { EmptyState, PageHeader, StatusChip, formatDate } from '../components/shared';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING_ACTIVATION', label: 'Pending activation' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'ARCHIVED', label: 'Archived' },
];

export function SchoolsPage() {
  const navigate = useNavigate();
  const [schools, setSchools] = useState<School[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .get<{ data: School[] }>(
          `/schools?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`
        )
        .then((result) => {
          if (!cancelled) {
            setSchools(result.data);
            setError(null);
          }
        })
        .catch((err) => {
          if (!cancelled) setError(err.message);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, status]);

  return (
    <>
      <PageHeader
        title="Client schools"
        subtitle="Every tenant registered on the XyraTech platform, with provisioning and subscription state."
        action={
          <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate('/schools/new')}>
            Register school
          </Button>
        }
      />

      <Card>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.6} sx={{ p: 2.2 }}>
          <TextField
            placeholder="Search by school name, code or city"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            fullWidth
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" sx={{ color: '#94a3b8' }} />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            sx={{ minWidth: { sm: 210 } }}
          >
            {STATUS_OPTIONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
        </Stack>

        {error && (
          <Alert severity="error" sx={{ mx: 2.2, mb: 2 }}>
            {error}
          </Alert>
        )}

        {loading ? (
          <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
            <CircularProgress size={28} />
          </Box>
        ) : schools.length === 0 ? (
          <EmptyState
            title="No schools match this view"
            description="Adjust the filters, or register the first client school."
          />
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>School</TableCell>
                  <TableCell>Location</TableCell>
                  <TableCell>Plan</TableCell>
                  <TableCell>School admin</TableCell>
                  <TableCell align="center">Users</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Registered</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {schools.map((school) => (
                  <TableRow
                    key={school.id}
                    hover
                    sx={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/schools/${school.id}`)}
                  >
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {school.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {school.code} · {school.boardAffiliation}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{school.city}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {school.state}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {school.planCode}
                      </Typography>
                      {school.subscriptionStatus && (
                        <Typography variant="caption" color="text.secondary">
                          {school.subscriptionStatus}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{school.invitationEmail || '—'}</Typography>
                      {school.invitationStatus && (
                        <Typography variant="caption" color="text.secondary">
                          Invitation {school.invitationStatus.toLowerCase()}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="center">{school.userCount}</TableCell>
                    <TableCell>
                      <StatusChip status={school.status} />
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="caption" color="text.secondary">
                        {formatDate(school.createdAt)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <ChevronRightRoundedIcon fontSize="small" sx={{ color: '#94a3b8' }} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Card>
    </>
  );
}
