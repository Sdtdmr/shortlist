/**
 * Veri katmanı. Üretimde Supabase (PostgREST, service key ile – RLS'yi yalnızca
 * sunucu aşabilir). Yerelde SUPABASE_URL yoksa .data/dev-db.json dosyası kullanılır.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { IS_DEPLOYED, SetupError, supabaseEnv } from './config.js';

export interface EventRow {
  id: string;
  display_name: string | null;
  gender_enc: string | null; // AES-GCM şifreli; düz metin asla saklanmaz
  pin_hash: string | null;
  reveal_mode: 'instant' | 'scheduled';
  reveal_at: string | null; // ISO
  pin_fail_count: number;
  pin_locked_until: string | null;
  session_version: number;
}

export interface QuestionRow {
  id: string;
  event_id: string;
  question: string;
  options: string[];
  correct_index: number;
  position: number;
}

export interface GuestRow {
  id: string;
  event_id: string;
  name: string;
  guess: 'K' | 'E';
  started_at: string;
  finished_at: string | null;
  revealed_at: string | null;
}

export interface Store {
  getEvent(id: string): Promise<EventRow | null>;
  saveEvent(row: EventRow): Promise<void>;
  updateEvent(id: string, patch: Partial<EventRow>): Promise<void>;
  listQuestions(eventId: string): Promise<QuestionRow[]>;
  replaceQuestions(eventId: string, rows: QuestionRow[]): Promise<void>;
  insertGuest(row: GuestRow): Promise<void>;
  updateGuest(id: string, patch: Partial<GuestRow>): Promise<void>;
  listGuests(eventId: string): Promise<GuestRow[]>;
}

/* ───────────────────────── Supabase ───────────────────────── */
class SupabaseStore implements Store {
  constructor(
    private url: string,
    private key: string,
  ) {}

  private async rest(pathAndQuery: string, init: RequestInit = {}): Promise<unknown> {
    const headers: Record<string, string> = {
      apikey: this.key,
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    // Eski tip service_role anahtarı bir JWT'dir; yeni sb_secret_ anahtarı yalnızca apikey ister.
    if (this.key.startsWith('eyJ')) headers.Authorization = `Bearer ${this.key}`;
    const res = await fetch(`${this.url}/rest/v1/${pathAndQuery}`, { ...init, headers });
    if (!res.ok) {
      if (res.status === 404 || res.status === 401 || res.status === 403) {
        const t = await res.text().catch(() => '');
        if (res.status === 404 && /PGRST20[0-9]|does not exist|schema cache/i.test(t))
          throw new SetupError("Kurulum eksik: Supabase'de tablolar yok. SQL Editor'da supabase/schema.sql dosyasını çalıştırın.");
        if (res.status === 401 || res.status === 403)
          throw new SetupError('Kurulum eksik: Supabase anahtarı geçersiz ya da service_role/secret anahtarı değil.');
      }
      // Gövdeyi loglamıyoruz (içinde şifreli de olsa veri olabilir); yalnızca durum kodu.
      throw new Error(`Supabase isteği başarısız (${res.status}) – ${pathAndQuery.split('?')[0]}`);
    }
    if (res.status === 204) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  async getEvent(id: string) {
    const rows = (await this.rest(`events?id=eq.${encodeURIComponent(id)}&select=*`)) as EventRow[];
    return rows[0] ?? null;
  }
  async saveEvent(row: EventRow) {
    await this.rest('events?on_conflict=id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ ...row, updated_at: new Date().toISOString() }),
    });
  }
  async updateEvent(id: string, patch: Partial<EventRow>) {
    await this.rest(`events?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
    });
  }
  async listQuestions(eventId: string) {
    return (await this.rest(
      `quiz_questions?event_id=eq.${encodeURIComponent(eventId)}&select=*&order=position.asc`,
    )) as QuestionRow[];
  }
  async replaceQuestions(eventId: string, rows: QuestionRow[]) {
    await this.rest(`quiz_questions?event_id=eq.${encodeURIComponent(eventId)}`, {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' },
    });
    if (rows.length) {
      await this.rest('quiz_questions', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify(rows),
      });
    }
  }
  async insertGuest(row: GuestRow) {
    await this.rest('guests', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(row),
    });
  }
  async updateGuest(id: string, patch: Partial<GuestRow>) {
    await this.rest(`guests?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(patch),
    });
  }
  async listGuests(eventId: string) {
    return (await this.rest(
      `guests?event_id=eq.${encodeURIComponent(eventId)}&select=*&order=started_at.desc&limit=2000`,
    )) as GuestRow[];
  }
}

/* ─────────────── Yerel geliştirme: JSON dosyası ─────────────── */
interface FileDb {
  events: Record<string, EventRow>;
  questions: QuestionRow[];
  guests: GuestRow[];
}

class FileStore implements Store {
  private file = path.resolve(process.cwd(), '.data', 'dev-db.json');
  private queue: Promise<unknown> = Promise.resolve();

  private async read(): Promise<FileDb> {
    try {
      return JSON.parse(await fs.readFile(this.file, 'utf8')) as FileDb;
    } catch {
      return { events: {}, questions: [], guests: [] };
    }
  }
  private async write(db: FileDb) {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    await fs.writeFile(this.file, JSON.stringify(db, null, 2));
  }
  /** Yazmaları sıraya koy (eşzamanlı isteklerde dosya bozulmasın). */
  private mutate(fn: (db: FileDb) => void): Promise<void> {
    const run = this.queue.then(async () => {
      const db = await this.read();
      fn(db);
      await this.write(db);
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  async getEvent(id: string) {
    return (await this.read()).events[id] ?? null;
  }
  saveEvent(row: EventRow) {
    return this.mutate((db) => {
      db.events[row.id] = { ...db.events[row.id], ...row };
    });
  }
  updateEvent(id: string, patch: Partial<EventRow>) {
    return this.mutate((db) => {
      if (db.events[id]) db.events[id] = { ...db.events[id], ...patch };
    });
  }
  async listQuestions(eventId: string) {
    return (await this.read()).questions
      .filter((q) => q.event_id === eventId)
      .sort((a, b) => a.position - b.position);
  }
  replaceQuestions(eventId: string, rows: QuestionRow[]) {
    return this.mutate((db) => {
      db.questions = db.questions.filter((q) => q.event_id !== eventId).concat(rows);
    });
  }
  insertGuest(row: GuestRow) {
    return this.mutate((db) => {
      db.guests.push(row);
    });
  }
  updateGuest(id: string, patch: Partial<GuestRow>) {
    return this.mutate((db) => {
      const g = db.guests.find((x) => x.id === id);
      if (g) Object.assign(g, patch);
    });
  }
  async listGuests(eventId: string) {
    return (await this.read()).guests
      .filter((g) => g.event_id === eventId)
      .sort((a, b) => b.started_at.localeCompare(a.started_at));
  }
}

let instance: Store | null = null;

export function store(): Store {
  if (instance) return instance;
  const sb = supabaseEnv();
  if (sb) {
    instance = new SupabaseStore(sb.url, sb.key);
  } else if (IS_DEPLOYED) {
    throw new SetupError('Kurulum eksik: Vercel ortam değişkenlerinde Supabase bağlantısı (URL ve gizli anahtar) bulunamadı.');
  } else {
    console.warn('[bebek-surprizi] Supabase ayarlı değil → yerel .data/dev-db.json kullanılıyor.');
    instance = new FileStore();
  }
  return instance;
}
