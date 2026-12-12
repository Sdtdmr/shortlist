import { defineConfig, loadEnv, type Plugin, type ViteDevServer, type PreviewServer } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Yerel geliştirmede /api/* isteklerini Vercel fonksiyonlarıyla aynı kodla yanıtlar.
 * (Vercel'de bu eklenti çalışmaz; orada api/ klasörü kullanılır.)
 */
function localApi(): Plugin {
  const mount = (server: ViteDevServer | PreviewServer) => {
    server.middlewares.use(async (req, res, next) => {
      const url = req.url || '';
      const m = url.match(/^\/api\/(state|game|reveal|parent)(?:\?|$)/);
      if (!m) return next();
      const { runRoute } = await import('./server/http.js');
      await runRoute(m[1] as 'state' | 'game' | 'reveal' | 'parent', req, res);
    });
  };
  return { name: 'local-api', configureServer: mount, configurePreviewServer: mount };
}

/** WhatsApp önizlemesi için og:image mutlak adres olmalı. */
function siteUrl(env: Record<string, string>): Plugin {
  const base =
    env.SITE_URL ||
    process.env.SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
  return {
    name: 'site-url',
    transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', base.replace(/\/+$/, '')),
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Sunucu kodu process.env'den okur; yerelde .env dosyasını oraya aktar.
  for (const k of ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'GENDER_ENC_KEY', 'TOKEN_SECRET', 'EVENT_ID']) {
    if (env[k] && !process.env[k]) process.env[k] = env[k];
  }
  return {
    plugins: [react(), localApi(), siteUrl(env)],
    // Kod React ile yazıldı; paket küçük olsun diye API-uyumlu Preact ile derlenir (~40 KB daha az JS).
    resolve: {
      alias: {
        react: 'preact/compat',
        'react-dom/client': 'preact/compat/client',
        'react-dom': 'preact/compat',
        'react/jsx-runtime': 'preact/jsx-runtime',
        'react/jsx-dev-runtime': 'preact/jsx-dev-runtime',
      },
    },
    build: { target: 'es2019', cssCodeSplit: true, assetsInlineLimit: 2048 },
    server: { host: true },
  };
});
