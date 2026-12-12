import { defineConfig, loadEnv, type Plugin, type ViteDevServer, type PreviewServer } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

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
  for (const k of ['SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY', 'GENDER_ENC_KEY', 'TOKEN_SECRET', 'EVENT_ID']) {
    if (env[k] && !process.env[k]) process.env[k] = env[k];
  }
  const demo = mode === 'demo'; // sunucusuz test linki derlemesi (npm run build:demo)
  return {
    base: demo ? './' : '/',
    plugins: [
      react(),
      localApi(),
      siteUrl(env),
      demo && {
        // Test derlemesinde oyun kuralları tarayıcıda çalışır: node:crypto yerine tarayıcı sürümü.
        name: 'demo-crypto',
        enforce: 'pre' as const,
        resolveId(source: string, importer?: string) {
          if (source === './crypto.js' && importer?.replace(/\\/g, '/').endsWith('/server/game.ts')) {
            return path.resolve(process.cwd(), 'server/crypto-browser.ts');
          }
          return null;
        },
      },
      demo && {
        name: 'demo-meta',
        transformIndexHtml: (html: string) =>
          html.replace(
            '</title>',
            '</title>\n    <meta name="claude:search" content="Leylek Postası: bebek cinsiyeti açıklama oyununun test sürümü. Hafıza kartları, leylek uçuşu, bilgi yarışması ve şifreli kutudan oluşan dört kilidi açıp sihirli kutuyu açarsın. Krem, mint ve şeftali tonlarında sevimli, mobil uyumlu bir oyun." />',
          ),
      },
    ],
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
    build: { target: 'es2019', cssCodeSplit: true, assetsInlineLimit: 2048, outDir: demo ? 'dist-demo' : 'dist' },
    server: { host: true },
  };
});
