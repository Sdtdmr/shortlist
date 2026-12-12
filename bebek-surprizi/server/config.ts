/**
 * Sunucu yapılandırması. Bu dosya ve server/ klasöründeki her şey
 * YALNIZCA sunucuda (Vercel fonksiyonları / yerel geliştirme) çalışır;
 * tarayıcı paketine hiçbir zaman girmez.
 */
import { createHash } from 'node:crypto';

/** Vercel üzerinde mi çalışıyoruz? (Orada eksik ayar = hata, sessiz geri dönüş yok.) */
export const IS_DEPLOYED = !!process.env.VERCEL;

export const EVENT_ID = (process.env.EVENT_ID || 'main').trim() || 'main';

function secretFrom(name: string): Buffer {
  const raw = process.env[name];
  if (raw && raw.length >= 32) return createHash('sha256').update(raw).digest();
  if (IS_DEPLOYED) {
    // Değeri değil sadece adını yazıyoruz.
    throw new Error(`${name} ortam değişkeni eksik ya da 32 karakterden kısa.`);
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
