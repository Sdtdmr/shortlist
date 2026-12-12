/**
 * Sunucu yapılandırması. Bu dosya ve server/ klasöründeki her şey
 * YALNIZCA sunucuda (Vercel fonksiyonları / yerel geliştirme) çalışır;
 * tarayıcı paketine hiçbir zaman girmez.
 */
import { createHash } from 'node:crypto';

/** Vercel üzerinde mi çalışıyoruz? (Orada eksik ayar = hata, sessiz geri dönüş yok.) */
export const IS_DEPLOYED = !!process.env.VERCEL;

export const EVENT_ID = (process.env.EVENT_ID || 'main').trim() || 'main';

/** Supabase bağlantısı: elle girilen adlar ya da Vercel'in Supabase entegrasyonunun eklediği adlar. */
export function supabaseEnv(): { url: string; key: string } | null {
  const env = process.env;
  // Entegrasyon isteğe bağlı bir ön ek ekleyebilir (ör. STORAGE_SUPABASE_URL): sonu tutan ilk adı al.
  const find = (...suffixes: string[]) => {
    for (const sfx of suffixes) {
      if (env[sfx]) return env[sfx]!;
      const k = Object.keys(env).find((n) => n.endsWith('_' + sfx) && env[n]);
      if (k) return env[k]!;
    }
    return '';
  };
  const url = find('SUPABASE_URL').trim().replace(/\/+$/, '');
  const key = find('SUPABASE_SERVICE_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY').trim();
  return url && key ? { url, key } : null;
}

export class SetupError extends Error {}

function secretFrom(name: string): Buffer {
  const raw = process.env[name];
  if (raw && raw.length >= 32) return createHash('sha256').update(raw).digest();
  if (IS_DEPLOYED) {
    // Ayrı anahtar verilmediyse sunucudaki Supabase gizli anahtarından türetilir (yalnızca sunucuda bulunur).
    // Not: Supabase anahtarı yenilenirse kayıtlı cinsiyet çözülemez; anne-baba panelden yeniden seçer.
    const sb = supabaseEnv();
    if (sb) return createHash('sha256').update(`bebek-surprizi:${name}:${sb.key}`).digest();
    throw new SetupError('Kurulum eksik: Vercel ortam değişkenlerinde Supabase bağlantısı bulunamadı.');
  }
  // Yalnızca yerel geliştirme için sabit anahtar.
  return createHash('sha256').update(`dev-only:${name}:do-not-use-in-production`).digest();
}

let encKeyCache: Buffer | null = null;
let tokenKeyCache: Buffer | null = null;

/** AES-256-GCM anahtarı (cinsiyet şifreleme). */
export function encKey(): Buffer {
  return (encKeyCache ??= secretFrom('GENDER_ENC_KEY'));
}

/** HMAC anahtarı (ilerleme jetonları, ebeveyn oturumu, oyun tohumları). */
export function tokenKey(): Buffer {
  return (tokenKeyCache ??= secretFrom('TOKEN_SECRET'));
}
