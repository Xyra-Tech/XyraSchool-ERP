import { Box, Stack, Typography } from '@mui/material';
import { NAVY } from '../theme';

export function Brand({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <Stack direction="row" spacing={1.4} alignItems="center">
      <Box
        sx={{
          width: 40,
          height: 40,
          borderRadius: 2.5,
          display: 'grid',
          placeItems: 'center',
          background: 'linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)',
          color: '#fff',
          fontWeight: 800,
          fontSize: 19,
          boxShadow: '0 6px 16px rgba(37, 99, 235, 0.28)',
        }}
      >
        X
      </Box>
      {!compact && (
        <Box>
          <Typography
            variant="subtitle1"
            sx={{ color: light ? '#fff' : NAVY, lineHeight: 1.1, fontWeight: 800 }}
          >
            XyraTech
          </Typography>
          <Typography
            variant="caption"
            sx={{ color: light ? 'rgba(255,255,255,0.62)' : '#6b7a90', letterSpacing: 0.3 }}
          >
            Platform Control
          </Typography>
        </Box>
      )}
    </Stack>
  );
}
