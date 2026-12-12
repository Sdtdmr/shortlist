import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
} from 'node:crypto';
import { encKey, tokenKey } from './config.js';

export type Gender = 'K' | 'E'; // K = Kız, E = Erkek

export function isGender(v: unknown): v is Gender {
  return v === 'K' || v === 'E';
}

/* ───────────── Cinsiyet şifreleme (AES-256-GCM) ─────────────
 * Düz metin her zaman 16 bayt: 1 bayt kod + 15 bayt rastgele dolgu.
 * Böylece "Kız" ve "Erkek" kayıtlarının şifreli metin uzunlukları
 * birebir aynıdır; veritabanına bakan biri uzunluktan bile tahmin yapamaz.
 * AAD olarak event_id kullanılır: şifreli değer başka bir etkinliğe kopyalanamaz.
 */
export function encryptGender(g: Gender, eventId: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encKey(), iv);
  cipher.setAAD(Buffer.from(`gender:${eventId}`));
  const plain = Buffer.concat([Buffer.from(g, 'ascii'), randomBytes(15)]);
  const ct = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return 'v1.' + Buffer.concat([iv, tag, ct]).toString('base64url');
}

export function decryptGender(stored: string | null | undefined, eventId: string): Gender | null {
  if (!stored || !stored.startsWith('v1.')) return null;
  try {
    const buf = Buffer.from(stored.slice(3), 'base64url');
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const ct = buf.subarray(28);
    const decipher = createDecipheriv('aes-256-gcm', encKey(), iv);
    decipher.setAAD(Buffer.from(`gender:${eventId}`));
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ct), decipher.final()]);
    const code = String.fromCharCode(plain[0]);
    return isGender(code) ? code : null;
  } catch {
    return null; // anahtar değişmiş ya da veri bozulmuş
  }
}

/* ───────────── PIN hash (scrypt) ───────────── */
function scrypt(pin: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCb(pin, salt, 32, { N: 16384, r: 8, p: 1 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pin, salt);
  return `scrypt$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

export async function verifyPin(pin: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false;
  const [algo, saltB64, keyB64] = stored.split('$');
  if (algo !== 'scrypt' || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, 'base64url');
  const actual = await scrypt(pin, Buffer.from(saltB64, 'base64url'));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/* ───────────── İmzalı jetonlar (HMAC-SHA256) ───────────── */
export function signToken(payload: object): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', tokenKey()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyToken<T>(token: unknown): T | null {
  if (typeof token !== 'string' || token.length > 2000) return null;
  const dot = token.indexOf('.');
  if (dot < 1) return null;
  const body = token.slice(0, dot);
  const sig = Buffer.from(token.slice(dot + 1), 'base64url');
  const expected = createHmac('sha256', tokenKey()).update(body).digest();
  if (sig.length !== expected.length || !timingSafeEqual(sig, expected)) return null;
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

/** Misafire özel ama tekrarlanabilir rastgelelik (şifre parçaları, soru karıştırma). */
export function seededRandom(label: string): () => number {
  const h = createHmac('sha256', tokenKey()).update(label).digest();
  let a = h.readUInt32LE(0) ^ h.readUInt32LE(4);
  // mulberry32
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWith<T>(arr: readonly T[], rnd: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
