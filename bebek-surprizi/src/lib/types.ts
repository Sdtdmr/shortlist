export type Gender = 'K' | 'E';

export interface Sym {
  id: string;
  e: string;
  label: string;
}

export interface EventState {
  configured: boolean;
  name: string | null;
  revealMode: 'instant' | 'scheduled';
  revealAt: string | null;
  now: number;
}

export type RevealResponse =
  | { status: 'demo' }
  | { status: 'wait'; revealAt: string; now: number }
  | {
      status: 'revealed';
      gender: Gender;
      guess: Gender;
      correct: boolean;
      stats: { K: number; E: number; total: number } | null; // GitHub Pages sürümünde yok
    };

export interface QuizQuestion {
  id: string;
  q: string;
  options: string[];
}

export interface QuizView {
  questions: QuizQuestion[];
  results: ({ correct: boolean; correctIndex: number } | null)[];
  hint: Record<string, number[]> | null;
  fails: number;
  attempt: number;
}

export interface QuizAnswer {
  correct: boolean;
  correctIndex: number;
  token: string;
  done: null | { passed: boolean; score: number; piece?: Sym; hintUnlocked?: boolean };
}
