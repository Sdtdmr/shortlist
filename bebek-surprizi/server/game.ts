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
];

export interface ServedQuestion {
  id: string;
  q: string;
  options: string[]; // misafire özel karışık sıra
  correct: number; // karışık sıradaki doğru indeks (asla istemciye gitmez)
}

export function quizFor(guestId: string, custom: QuestionRow[]): ServedQuestion[] {
  const rnd = seededRandom(`quiz:${guestId}`);
  const own: QuizSource[] = custom.slice(0, 5).map((c) => ({
    id: `c-${c.id}`,
    q: c.question,
    options: c.options,
    correct: c.correct_index,
  }));
  const fill = shuffleWith(DEFAULT_QUESTIONS, rnd).slice(0, Math.max(0, 5 - own.length));
  return [...own, ...fill].map((src) => {
    const r = seededRandom(`opts:${guestId}:${src.id}`);
    const idx = shuffleWith([0, 1, 2, 3], r);
    return {
      id: src.id,
      q: src.q,
      options: idx.map((i) => src.options[i]),
      correct: idx.indexOf(src.correct),
    };
  });
}

/** 50/50 ipucu: her soru için elenecek iki yanlış şık. */
export function quizHint(guestId: string, questions: ServedQuestion[]): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const q of questions) {
    const r = seededRandom(`hint:${guestId}:${q.id}`);
    const wrong = shuffleWith([0, 1, 2, 3].filter((i) => i !== q.correct), r);
    out[q.id] = wrong.slice(0, 2).sort();
  }
  return out;
}

export const QUIZ_PASS = 3;
