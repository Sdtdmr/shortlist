import type { EventState, QuizQuestion, RevealResponse, Sym } from './types';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data: Record<string, unknown> = {},
  ) {
    super(message);
  }
  get code() {
    return typeof this.data.code === 'string' ? this.data.code : undefined;
  }
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'İnternet bağlantını kontrol edip tekrar dener misin? 📶');
  }
  let data: Record<string, unknown> = {};
  try {
    data = await res.json();
  } catch {
    /* boş yanıt */
  }
  if (!res.ok) {
    throw new ApiError(res.status, typeof data.error === 'string' ? data.error : 'Bir şeyler ters gitti 🙈', data);
  }
  return data as T;
}

const game = <T>(action: string, extra: Record<string, unknown> = {}) => request<T>('/api/game', { action, ...extra });

export const api = {
  state: () => request<EventState>('/api/state'),

  start: (name: string, guess: string, demo: boolean) => game<{ token: string }>('start', { name, guess, demo }),
  complete: (token: string, lock: 1 | 2) => game<{ token: string; piece: Sym }>('complete', { token, lock }),
  quiz: (token: string) =>
    game<{ questions: QuizQuestion[]; hint: Record<string, number[]> | null; fails: number }>('quiz', { token }),
  quizSubmit: (token: string, answers: Record<string, number>) =>
    game<{ ok: boolean; score: number; token: string; piece?: Sym; hintUnlocked?: boolean }>('quiz-submit', {
      token,
      answers,
    }),
  riddle: (token: string) =>
    game<{ intro: string; lines: string[]; keys: Sym[]; earned: Sym[]; hint: Sym[] }>('riddle', { token }),
  codeSubmit: (token: string, code: string[]) =>
    game<{ ok: boolean; token: string; hintUnlocked?: boolean }>('code-submit', { token, code }),

  reveal: (token: string) => request<RevealResponse>('/api/reveal', { token }),

  parent: <T>(action: string, extra: Record<string, unknown> = {}) => request<T>('/api/parent', { action, ...extra }),
};

/** Jetonun herkese açık kısmı (imzasız okunur; yalnızca ilerleme göstermek için). */
export function tokenLocks(token: string): number {
  try {
    const body = token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(body)).l ?? 0;
  } catch {
    return 0;
  }
}
