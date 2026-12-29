/** lower case, no accents, "ue" = "ü", every other character is a gap */
export const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/([aou])e/g, '$1')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** How many typing mistakes a word may have: none below 4 letters, one up to 6, two up to 10, then three. */
const allowed = (w: string) => (/\d/.test(w) || w.length < 4 ? 0 : w.length < 7 ? 1 : w.length < 11 ? 2 : 3);

/**
 * Fewest mistakes (wrong, missing, extra or swapped letters) with which `word` occurs somewhere in `text`.
 * Starting anywhere is free, so parts of long words ("drüken" in "Bankdrücken") and half-typed words are found.
 */
export function mistakes(word: string, text: string): number {
  let before: number[] = [];
  let last = new Array<number>(text.length + 1).fill(0);
  for (let i = 1; i <= word.length; i++) {
    const row = [i];
    for (let j = 1; j <= text.length; j++) {
      const same = word[i - 1] === text[j - 1];
      let v = Math.min(last[j - 1] + (same ? 0 : 1), last[j] + 1, row[j - 1] + 1);
      if (i > 1 && j > 1 && word[i - 1] === text[j - 2] && word[i - 2] === text[j - 1]) v = Math.min(v, before[j - 2] + 1);
      row.push(v);
    }
    before = last;
    last = row;
  }
  return Math.min(...last);
}

/** Total mistakes over all words, or null when one of them has too many. `text` has to be `plain`. */
export function fuzzy(text: string, q: string): number | null {
  let sum = 0;
  for (const w of plain(q).split(' ').filter(Boolean)) {
    if (text.includes(w)) continue;
    const max = allowed(w);
    const n = max ? mistakes(w, text) : 1;
    if (n > max) return null;
    sum += n;
  }
  return sum;
}

/** Every word occurs, or all of them written together. */
export function exact(text: string, q: string): boolean {
  const words = plain(q).split(' ').filter(Boolean);
  return words.every((w) => text.includes(w)) || text.includes(words.join(''));
}

/** Exact hits in the given order; only without any (and when wished) the ones with the fewest mistakes. */
export function search<T>(list: T[], q: string, text: (x: T) => string, typos: boolean): { items: T[]; guess: boolean } {
  if (!plain(q)) return { items: list, guess: false };
  const hits = list.filter((x) => exact(text(x), q));
  if (hits.length || !typos) return { items: hits, guess: false };
  const near = list
    .map((x) => ({ x, n: fuzzy(text(x), q) }))
    .filter((r): r is { x: T; n: number } => r.n !== null)
    .sort((a, b) => a.n - b.n);
  // clearly worse ones only add noise
  const items = near.filter((r) => r.n <= near[0].n + 1).map((r) => r.x);
  return { items, guess: items.length > 0 };
}
