import { defineConfig, type PreviewServer, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createApi } from './server/api.mjs';

function registerApi(server: ViteDevServer | PreviewServer) {
  const api = createApi();
  server.middlewares.use(api.middleware);
  server.httpServer?.once('close', api.close);
}

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'local-pos',
    configureServer: registerApi,
    configurePreviewServer: registerApi,
  }],
});
