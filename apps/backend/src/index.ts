import { createPortalApp } from './app';
import { createPlatformApp } from './modules/platform/app';

const PORT = Number(process.env.PORT || 4100);
const PLATFORM_PORT = Number(process.env.PLATFORM_API_PORT || 4200);

const portalApp = createPortalApp();
const platformApp = createPlatformApp();

portalApp.listen(PORT, () => {
  console.log(`XyraTech Backend API (Portal & Staff) listening on http://localhost:${PORT}`);
});

platformApp.listen(PLATFORM_PORT, () => {
  console.log(`XyraTech Platform API (Super Admin) listening on http://localhost:${PLATFORM_PORT}`);
});

