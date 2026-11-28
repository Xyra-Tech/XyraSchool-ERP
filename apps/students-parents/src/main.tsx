import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { theme } from '@xyratech/shared-ui/theme';
import { PortalRouter } from './app/router/PortalRouter';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <PortalRouter />
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
);
