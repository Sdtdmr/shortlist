/**
 * GitHub Pages sürümü: etkinlik ayarları paylaşım linkinin #k=... kısmında taşınır.
 * Cinsiyet AES-GCM ile şifrelenir ve 16 bayta tamamlanır (Kız/Erkek linkleri aynı uzunlukta).
 * Not: sunucu olmadığı için çözme kodu sayfadadır; amaç sıradan meraklının linke/koda bakarak
 * cinsiyeti görememesidir. Kararlı bir yazılımcıya karşı tam koruma değildir.
 */
import type { Gender } from './types';

export interface StaticConfig {
  v: 1;
  id: string; // etkinlik kimliği (tuz + ilerleme anahtarı)
  n: string; // görünen ad
  r: string | null; // açılış zamanı (ISO) ya da hemen
  g: string; // şifreli cinsiyet
}

const te = new TextEncoder();
const td = new TextDecoder();

function b64u(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function aesKey(id: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', te.encode('leylek-postasi/kutu/v1'), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: te.encode('bebek:' + id), iterations: 60000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export function cryptoAvailable() {
  return typeof crypto !== 'undefined' && !!crypto.subtle;
}

export async function makeConfig(name: string, gender: Gender, revealAt: string | null): Promise<StaticConfig> {
  const id = b64u(crypto.getRandomValues(new Uint8Array(9)));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new Uint8Array(16);
  crypto.getRandomValues(plain);
  plain[0] = gender.charCodeAt(0);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(id) }, await aesKey(id), plain));
  const all = new Uint8Array(iv.length + ct.length);
  all.set(iv);
  all.set(ct, iv.length);
  return { v: 1, id, n: name, r: revealAt, g: b64u(all) };
}

export async function revealGender(cfg: StaticConfig): Promise<Gender | null> {
  try {
    const all = unb64u(cfg.g);
    const pt = new Uint8Array(
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12), additionalData: te.encode(cfg.id) }, await aesKey(cfg.id), all.slice(12)),
    );
    const c = String.fromCharCode(pt[0]);
    return c === 'K' || c === 'E' ? c : null;
  } catch {
    return null;
  }
}

export function encodeConfig(cfg: StaticConfig): string {
  return b64u(te.encode(JSON.stringify(cfg)));
}

/** Sayfanın kendi adresindeki #k=... ayarlarını oku. */
export function readConfig(): StaticConfig | null {
  try {
    const m = window.location.hash.match(/[#&]k=([A-Za-z0-9_-]+)/);
    if (!m) return null;
    const cfg = JSON.parse(td.decode(unb64u(m[1]))) as StaticConfig;
    return cfg && cfg.v === 1 && typeof cfg.g === 'string' && typeof cfg.id === 'string' ? cfg : null;
  } catch {
    return null;
  }
}

export function baseUrl() {
  return window.location.origin + window.location.pathname;
}

export function shareLink(cfg: StaticConfig) {
  return `${baseUrl()}#k=${encodeConfig(cfg)}`;
}
