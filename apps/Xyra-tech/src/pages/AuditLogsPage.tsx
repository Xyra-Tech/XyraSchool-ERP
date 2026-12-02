import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Card,
  CircularProgress,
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
import { api } from '../api';
import type { AuditLog, School } from '../types';
import { EmptyState, PageHeader, StatusChip, actionLabel, formatDateTime } from '../components/shared';

export function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [schoolId, setSchoolId] = useState('');
  const [action, setAction] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ data: School[] }>('/schools')
      .then((result) => setSchools(result.data))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .get<{ data: AuditLog[] }>(
        `/audit-logs?schoolId=${encodeURIComponent(schoolId)}&action=${encodeURIComponent(action)}&limit=200`
      )
      .then((result) => {
        setLogs(result.data);
        setError(null);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [schoolId, action]);

  const actions = Array.from(new Set(logs.map((log) => log.action))).sort();

  return (
    <>
      <PageHeader
        title="Audit trail"
        subtitle="Append-only record of privileged platform actions. Entries cannot be edited or deleted from the application."
      />

      <Card>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.6} sx={{ p: 2.2 }}>
          <TextField select label="School" value={schoolId} onChange={(event) => setSchoolId(event.target.value)} sx={{ minWidth: 240 }}>
            <MenuItem value="">All schools</MenuItem>
            {schools.map((school) => (
              <MenuItem key={school.id} value={school.id}>
                {school.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField select label="Action" value={action} onChange={(event) => setAction(event.target.value)} sx={{ minWidth: 240 }}>
            <MenuItem value="">All actions</MenuItem>
            {actions.map((value) => (
              <MenuItem key={value} value={value}>
                {actionLabel(value)}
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
        ) : logs.length === 0 ? (
          <EmptyState title="No audit entries" description="Privileged actions will appear here as they occur." />
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Timestamp</TableCell>
                  <TableCell>Action</TableCell>
                  <TableCell>Actor</TableCell>
                  <TableCell>School</TableCell>
                  <TableCell>Target</TableCell>
                  <TableCell>Result</TableCell>
                  <TableCell>IP</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id} hover>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Typography variant="caption" color="text.secondary">
                        {formatDateTime(log.created_at)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {actionLabel(log.action)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{log.actor_email || 'System'}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {(log.actor_role || '—').replaceAll('_', ' ')}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {log.school_name || 'Platform'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" color="text.secondary">
                        {log.target_type.replaceAll('_', ' ')}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <StatusChip status={log.result} />
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" color="text.secondary">
                        {log.ip_address || '—'}
                      </Typography>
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
