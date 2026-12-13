import { createApi } from './api.mjs';

const api = createApi();
try {
  const token = api.issueOwnerLink();
  console.log('Open this private link in the original register browser within 30 minutes.');
  console.log('http://localhost:' + (process.env.PORT || 5173) + '/#/owner-setup/' + token);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  api.close();
}
