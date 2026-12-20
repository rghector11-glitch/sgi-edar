import { defineConfig, loadEnv } from 'vite';

/**
 * Política de seguridad de contenidos (CSP) para la versión publicada.
 * El navegador solo ejecuta código de la propia app y solo se conecta a
 * Google/Firebase y al servidor de mapas. Protege frente a inyección de código (XSS).
 * En desarrollo no se aplica (Vite necesita scripts propios para recargar en caliente).
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https://*.tile.openstreetmap.org",
  "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://*.firebaseapp.com",
  "frame-src 'self' https://*.firebaseapp.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const cspPlugin = () => ({
  name: 'sgi-csp',
  apply: 'build',
  transformIndexHtml: (html) => html.replace('<meta charset="UTF-8">', `<meta charset="UTF-8">\n  <meta http-equiv="Content-Security-Policy" content="${CSP}">\n  <meta name="referrer" content="strict-origin-when-cross-origin">`),
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    // En GitHub Pages la app vive en /nombre-repo/
    base: env.VITE_BASE_PATH || '/',
    plugins: [cspPlugin()],
    build: {
      outDir: 'dist',
      sourcemap: false,
      chunkSizeWarningLimit: 900,
    },
    server: { port: 5173, open: false },
  };
});
