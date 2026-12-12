import { defineConfig, loadEnv, type Plugin, type ViteDevServer, type PreviewServer } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { readFileSync } from 'node:fs';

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

/** GitHub Pages sürümü: JS ve CSS'i index.html'e göm, favicon'u veri adresine çevir, mutlak adres isteyen OG etiketlerini at. */
function singleFile(): Plugin {
  return {
    name: 'single-file',
    enforce: 'post',
    transformIndexHtml: {
      order: 'pre',
      handler: (html: string) =>
        html
          .split('\n')
          .filter((l) => !l.includes('__SITE_URL__'))
          .join('\n')
          .replace(
            /<link rel="icon"[^>]*>/,
            `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(readFileSync(path.resolve(process.cwd(), 'public/favicon.svg'), 'utf8'))}" />`,
          ),
    },
    generateBundle(_opts, bundle) {
      const html = Object.values(bundle).find((a) => a.type === 'asset' && a.fileName === 'index.html');
      if (!html || html.type !== 'asset') return;
      let src = String(html.source);
      for (const [name, item] of Object.entries(bundle)) {
        if (item.type === 'chunk') {
          const code = item.code.replace(/__VITE_PRELOAD__/g, 'void 0').replace(/<\/script/gi, '<\\/script');
          src = src.replace(new RegExp(`<script[^>]*src="[^"]*${item.fileName.replace(/[.]/g, '\\.')}"[^>]*></script>`), () => `<script type="module">${code}</script>`);
          delete bundle[name];
        } else if (item.fileName.endsWith('.css')) {
          src = src.replace(new RegExp(`<link[^>]*href="[^"]*${item.fileName.replace(/[.]/g, '\\.')}"[^>]*>`), () => `<style>${String(item.source)}</style>`);
          delete bundle[name];
        }
      }
      html.source = src;
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Sunucu kodu process.env'den okur; yerelde .env dosyasını oraya aktar.
  for (const k of ['SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY', 'GENDER_ENC_KEY', 'TOKEN_SECRET', 'EVENT_ID']) {
    if (env[k] && !process.env[k]) process.env[k] = env[k];
  }
  const demo = mode === 'demo' || mode === 'static'; // sunucusuz derlemeler (test linki / GitHub Pages)
  const single = mode === 'static'; // GitHub Pages: her şey tek index.html içinde
  return {
    base: demo ? './' : '/',
    publicDir: single ? false : 'public',
    plugins: [
      single && singleFile(),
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
        ...(single
          ? {
              '@fontsource/baloo-2/600.css': path.resolve(process.cwd(), 'src/fonts-static.css'),
              '@fontsource/baloo-2/800.css': path.resolve(process.cwd(), 'src/empty.css'),
            }
          : {}),
      },
    },
    build: single
      ? {
          target: 'es2019',
          outDir: 'dist-static',
          cssCodeSplit: false,
          modulePreload: false,
          assetsInlineLimit: 1_000_000, // fontlar CSS'e gömülsün
          rollupOptions: { output: { inlineDynamicImports: true } },
        }
      : { target: 'es2019', cssCodeSplit: true, assetsInlineLimit: 2048, outDir: demo ? 'dist-demo' : 'dist' },
    server: { host: true },
  };
});
