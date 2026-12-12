/**
 * Oyun kuralları: şifre parçaları, bilmece, bilgi yarışması.
 * Doğru cevaplar ve şifre sırası yalnızca burada (sunucuda) hesaplanır.
 */
import { seededRandom, shuffleWith } from './crypto.js';
import type { QuestionRow } from './store.js';

export interface PublicSymbol {
  id: string;
  e: string; // emoji
  label: string;
}

interface SymbolDef extends PublicSymbol {
  clue: string; // bilmecede kullanılan sıfat-fiil tarifi
}

const SYMBOLS: SymbolDef[] = [
  { id: 'ay', e: '🌙', label: 'Ay', clue: 'geceleri gökyüzünde gülümseyen' },
  { id: 'yildiz', e: '⭐', label: 'Yıldız', clue: 'karanlıkta göz kırpıp dilek tutturan' },
  { id: 'gunes', e: '☀️', label: 'Güneş', clue: 'sabahları herkesi ilk uyandıran' },
  { id: 'gokkusagi', e: '🌈', label: 'Gökkuşağı', clue: 'yağmurdan sonra yedi renge bürünen' },
  { id: 'bulut', e: '☁️', label: 'Bulut', clue: 'pamuk gibi yumuşak ama hiç yenmeyen' },
  { id: 'biberon', e: '🍼', label: 'Biberon', clue: 'mama saatinde hep el altında duran' },
  { id: 'ayicik', e: '🧸', label: 'Ayıcık', clue: 'gece boyu sarılmaya hazır bekleyen' },
  { id: 'ordek', e: '🦆', label: 'Ördek', clue: 'banyo küvetinde vak vak diye yüzen' },
];

const pub = (s: SymbolDef): PublicSymbol => ({ id: s.id, e: s.e, label: s.label });

export interface GuestPuzzle {
  pieces: SymbolDef[]; // kilit 1, 2, 3'te kazanılan parçalar (sırasıyla)
  order: SymbolDef[]; // kutuya girilmesi gereken doğru sıra
  decoys: SymbolDef[];
}

export function puzzleFor(guestId: string): GuestPuzzle {
  const rnd = seededRandom(`puzzle:${guestId}`);
  const all = shuffleWith(SYMBOLS, rnd);
  const pieces = all.slice(0, 3);
  let order = shuffleWith(pieces, rnd);
  // Kazanma sırasıyla aynı olmasın ki bilmece gerçekten okunmak zorunda kalsın.
  if (order.every((s, i) => s.id === pieces[i].id)) order = [order[1], order[2], order[0]];
  return { pieces, order, decoys: all.slice(3, 6) };
}

export function pieceForLock(guestId: string, lock: 1 | 2 | 3): PublicSymbol {
  return pub(puzzleFor(guestId).pieces[lock - 1]);
}

const POSITION_PHRASES: [string, string][][] = [
  [
    ['İlk sıraya ', ' gelsin.'],
    ['En başta ', ' dursun.'],
  ],
  [
    ['Ortaya ', ' yerleşsin.'],
    ['İkinci sıra, ', ' için ayrıldı.'],
  ],
  [
    ['En sona ', ' kalsın.'],
    ['Son sırada ', ' beklesin.'],
  ],
];

export function riddleFor(guestId: string, codeFails: number) {
  const { pieces, order, decoys } = puzzleFor(guestId);
  const rnd = seededRandom(`riddle:${guestId}`);
  const lines = order.map((s, pos) => {
    const [a, b] = POSITION_PHRASES[pos][Math.floor(rnd() * 2)];
    return `${a}${s.clue}${b}`;
  });
  return {
    intro: 'Leylek, kutunun kapağına şu bilmeceyi kazımış:',
    lines: shuffleWith(lines, rnd), // cümleler karışık sırada: dikkatli okumak gerek
    keys: shuffleWith([...pieces, ...decoys], rnd).map(pub),
    earned: pieces.map(pub),
    // 3 hatadan sonra: ilk sembol gösterilir. 6 hatadan sonra: ikinci de.
    hint: codeFails >= 6 ? order.slice(0, 2).map(pub) : codeFails >= 3 ? [pub(order[0])] : [],
  };
}

export function checkCode(guestId: string, code: unknown): boolean {
  if (!Array.isArray(code) || code.length !== 3) return false;
  const { order } = puzzleFor(guestId);
  return order.every((s, i) => code[i] === s.id);
}

/* ───────────────────────── Bilgi yarışması ───────────────────────── */
interface QuizSource {
  id: string;
  q: string;
  options: string[]; // options[correct] doğru cevaptır
  correct: number;
}

const DEFAULT_QUESTIONS: QuizSource[] = [
  { id: 'd-uyku', q: 'Yeni doğan bir bebek günde ortalama kaç saat uyur?', options: ['14–17 saat', '8–10 saat', '4–6 saat', '20–24 saat'], correct: 0 },
  { id: 'd-kemik', q: 'Bebekler yaklaşık kaç kemikle doğar?', options: ['Yaklaşık 300', 'Tam 206', 'Yaklaşık 150', 'Yaklaşık 450'], correct: 0 },
  { id: 'd-goz', q: 'Yeni doğan bir bebek en net hangi mesafeyi görür?', options: ['20–30 cm', '1 metre', '3 metre', '10 metre'], correct: 0 },
  { id: 'd-dis', q: 'Bebeklerde ilk diş genellikle kaçıncı ay civarında çıkar?', options: ['6. ay', '2. ay', '12. ay', '18. ay'], correct: 0 },
  { id: 'd-tat', q: 'Bebeklerin doğuştan en çok sevdiği tat hangisidir?', options: ['Tatlı', 'Ekşi', 'Acı', 'Tuzlu'], correct: 0 },
  { id: 'd-bez', q: 'Bir bebek ilk yılında yaklaşık kaç bez kullanır?', options: ['Yaklaşık 2.500', 'Yaklaşık 300', 'Yaklaşık 800', 'Yaklaşık 10.000'], correct: 0 },
  { id: 'd-gulus', q: 'Bebekler ilk “sosyal gülümsemesini” genellikle ne zaman yapar?', options: ['6–8. hafta', 'Doğduğu gün', '6. ay', '1 yaşında'], correct: 0 },
  { id: 'd-kalp', q: 'Yeni doğan bir bebeğin kalbi dakikada yaklaşık kaç kez atar?', options: ['120–160', '60–80', '40–60', '220–250'], correct: 0 },
  { id: 'd-refleks', q: 'Bebeğin avucuna dokununca parmağını sıkıca kavramasına ne denir?', options: ['Yakalama refleksi', 'Moro refleksi', 'Emme refleksi', 'Adım refleksi'], correct: 0 },
  { id: 'd-kirk', q: 'Doğumdan sonraki 40. günde yapılan geleneğin adı nedir?', options: ['Kırk çıkarma', 'Kına gecesi', 'Diş buğdayı', 'Asker uğurlama'], correct: 0 },
  { id: 'd-bugday', q: 'Bebeğin ilk dişi çıktığında yapılan geleneksel kutlama hangisidir?', options: ['Diş buğdayı', 'Lohusa şerbeti', 'Kırk hamamı', 'Söz kesme'], correct: 0 },
  { id: 'd-kilo', q: 'Bebekler doğum kilolarını genellikle ne zaman ikiye katlar?', options: ['5. ay civarı', '1. ay', '2 yaşında', '3. hafta'], correct: 0 },
  { id: 'd-parmakizi', q: 'Bebeğin parmak izleri anne karnında ne zaman oluşur?', options: ['3–4. ay civarı', 'Doğumdan sonra', '9. ayın son günü', '1 yaşında'], correct: 0 },
  { id: 'd-emzirme', q: 'İlk haftalarda bir bebek günde kaç kez beslenir?', options: ['8–12 kez', '2–3 kez', '4–5 kez', '25–30 kez'], correct: 0 },
  { id: 'd-gozyasi', q: 'Bebekler ilk aylarda gözyaşı dökmeden ağlar. Gerçek gözyaşı ne zaman başlar?', options: ['1–3 ay arası', 'Doğduğu gün', '1 yaşında', '3 yaşında'], correct: 0 },
];

export interface ServedQuestion {
  id: string;
  q: string;
  options: string[]; // misafire özel karışık sıra
  correct: number; // karışık sıradaki doğru indeks (cevaplanana kadar istemciye gitmez)
}

/**
 * Bir denemenin 5 sorusu. Önce ailenin kendi soruları (ilk 5), kalan yerler varsayılan havuzdan
 * doldurulur. Cevaplar her soruda gösterildiği için her yeni denemede havuzdan FARKLI sorular gelir
 * ve şıkların sırası değişir: ezberleyip geçmek mümkün olmasın.
 */
export function quizFor(guestId: string, custom: QuestionRow[], attempt = 0): ServedQuestion[] {
  const own: QuizSource[] = custom.slice(0, 5).map((c) => ({
    id: `c-${c.id}`,
    q: c.question,
    options: c.options,
    correct: c.correct_index,
  }));
  const need = Math.max(0, 5 - own.length);
  const pool = shuffleWith(DEFAULT_QUESTIONS, seededRandom(`quiz:${guestId}`));
  const fill = Array.from({ length: need }, (_, i) => pool[(attempt * need + i) % pool.length]);
  return shuffleWith([...own, ...fill], seededRandom(`order:${guestId}:${attempt}`)).map((src) => {
    const idx = shuffleWith([0, 1, 2, 3], seededRandom(`opts:${guestId}:${attempt}:${src.id}`));
    return { id: src.id, q: src.q, options: idx.map((i) => src.options[i]), correct: idx.indexOf(src.correct) };
  });
}

/** 50/50 ipucu: her soru için elenecek iki yanlış şık. */
export function quizHint(guestId: string, questions: ServedQuestion[], attempt = 0): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const q of questions) {
    const r = seededRandom(`hint:${guestId}:${attempt}:${q.id}`);
    const wrong = shuffleWith([0, 1, 2, 3].filter((i) => i !== q.correct), r);
    out[q.id] = wrong.slice(0, 2).sort();
  }
  return out;
}

export const QUIZ_PASS = 3;

/** Jetonda tutulan yarışma durumu. */
export interface QuizTok {
  qf: number; // başarısız deneme sayısı
  qa?: number; // deneme numarası (soru setini belirler)
  qm?: number; // cevaplanan soruların bit maskesi
  qc?: number; // doğru cevaplananların bit maskesi
}

const bits = (n: number) => n.toString(2).replace(/0/g, '').length;

export function quizView(guestId: string, custom: QuestionRow[], t: QuizTok) {
  const attempt = t.qa ?? 0;
  const qs = quizFor(guestId, custom, attempt);
  return {
    questions: qs.map(({ id, q, options }) => ({ id, q, options })),
    // yalnızca CEVAPLANMIŞ soruların sonucu döner
    results: qs.map((q, i) => (((t.qm ?? 0) >> i) & 1 ? { correct: !!(((t.qc ?? 0) >> i) & 1), correctIndex: q.correct } : null)),
    hint: t.qf >= 3 ? quizHint(guestId, qs, attempt) : null,
    fails: t.qf,
    attempt,
  };
}

export type QuizAnswerResult =
  | { error: string }
  | { correct: boolean; correctIndex: number; next: QuizTok; done: null | { passed: boolean; score: number } };

export function quizAnswer(guestId: string, custom: QuestionRow[], t: QuizTok, index: unknown, choice: unknown): QuizAnswerResult {
  const qs = quizFor(guestId, custom, t.qa ?? 0);
  if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= qs.length) return { error: 'bad_index' };
  if (choice !== 0 && choice !== 1 && choice !== 2 && choice !== 3) return { error: 'bad_choice' };
  const qm = t.qm ?? 0;
  if ((qm >> index) & 1) return { error: 'Bu soruyu zaten cevapladın.' };
  const q = qs[index];
  const correct = choice === q.correct;
  const next: QuizTok = { ...t, qm: qm | (1 << index), qc: (t.qc ?? 0) | (correct ? 1 << index : 0) };
  if (bits(next.qm!) < qs.length) return { correct, correctIndex: q.correct, next, done: null };
  const score = bits(next.qc!);
  const passed = score >= QUIZ_PASS;
  return {
    correct,
    correctIndex: q.correct,
    next: passed ? next : { ...next, qf: t.qf + 1, qa: (t.qa ?? 0) + 1, qm: 0, qc: 0 },
    done: { passed, score },
  };
}
