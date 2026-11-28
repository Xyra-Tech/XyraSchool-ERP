import { createPortalApp } from './app';

const PORT = Number(process.env.PORT || 4100);
const app = createPortalApp();

app.listen(PORT, () => {
  console.log(`XyraTech Parent & Student Portal API listening on http://localhost:${PORT}`);
});
