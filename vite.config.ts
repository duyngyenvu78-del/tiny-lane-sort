import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Local dev/preview không có header Vercel: /api/geo trả rỗng sạch sẽ. */
const localGeo = (): Plugin => {
  const handle = (server: { middlewares: { use: (path: string, fn: (req: unknown, res: any) => void) => void } }) => {
    server.middlewares.use('/api/geo', (_req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.end('{"country":null,"suggestedLang":null}');
    });
  };
  return { name: 'local-geo', configureServer: handle, configurePreviewServer: handle };
};

export default defineConfig({
  plugins: [react(), localGeo()],
  build: { target: ['es2020', 'safari14'], assetsInlineLimit: 0 },
});
