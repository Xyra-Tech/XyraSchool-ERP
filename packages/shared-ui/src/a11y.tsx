import React, { useEffect } from 'react';
import { Box } from '@mui/material';

/**
 * Keyboard-only shortcut that lets users jump past the navigation into the
 * page content. Rendered once per shell; pair it with a `main` element that
 * has the same `targetId` and `tabIndex={-1}`.
 */
export const SkipToContent: React.FC<{ targetId?: string; label?: string }> = ({
  targetId = 'main-content',
  label = 'Skip to main content',
}) => (
  <Box
    component="a"
    href={`#${targetId}`}
    onClick={(event) => {
      const target = document.getElementById(targetId);
      if (!target) return;
      event.preventDefault();
      target.focus();
      target.scrollIntoView({ block: 'start' });
    }}
    sx={{
      position: 'fixed',
      top: 10,
      left: 10,
      zIndex: 2000,
      transform: 'translateY(-160%)',
      px: 2,
      py: 1,
      borderRadius: 2,
      bgcolor: 'primary.main',
      color: 'primary.contrastText',
      fontSize: '0.82rem',
      fontWeight: 700,
      textDecoration: 'none',
      boxShadow: '0 8px 20px -8px rgba(15, 23, 42, 0.5)',
      transition: 'transform 0.15s ease',
      '&:focus-visible': {
        transform: 'translateY(0)',
        outline: '2px solid #0f172a',
        outlineOffset: 2,
      },
      '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
    }}
  >
    {label}
  </Box>
);

/**
 * Keeps `document.title` in sync with the current screen so browser tabs,
 * history entries and screen-reader announcements name the page.
 */
export function useDocumentTitle(title: string | undefined, appName: string): void {
  useEffect(() => {
    const next = title ? `${title} — ${appName}` : appName;
    if (document.title !== next) document.title = next;
  }, [title, appName]);
}

export const MAIN_CONTENT_ID = 'main-content';

/** Props to spread on the shell's `<main>` landmark. */
export const mainLandmarkProps = {
  id: MAIN_CONTENT_ID,
  tabIndex: -1,
  sx: { outline: 'none' },
} as const;
