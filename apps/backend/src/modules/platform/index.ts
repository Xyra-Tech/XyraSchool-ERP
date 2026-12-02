import { createPlatformApp } from './app';

const port = Number(process.env.PLATFORM_API_PORT || 4200);
const app = createPlatformApp();

app.listen(port, () => {
  console.log(`XyraTech Platform API listening on http://localhost:${port}/api/v1/platform`);
});
