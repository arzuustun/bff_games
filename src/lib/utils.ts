import { LETTERS } from '../data'

export type Mark = 'y' | 's' | 'n' // yeri doğru, yeri yanlış, kelimede yok

export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ')
export const upper = (s: string) => s.toLocaleUpperCase('tr')
export const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase('tr') === b.trim().toLocaleLowerCase('tr')
export const isLetters = (s: string) => [...s].every((c) => LETTERS.includes(c))
export const random = (n: number) => Math.floor(Math.random() * n)
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = random(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 125 -> "2:05" */
export const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** Tahmini gizli kelimeyle karşılaştırır. Tekrarlanan harfler yalnızca kelimede geçtiği kadar işaretlenir. */
export function scoreGuess(guess: string, secret: string): Mark[] {
  const marks: Mark[] = Array(guess.length).fill('n')
  const rest: Record<string, number> = {}
  ;[...secret].forEach((c, i) => {
    if (guess[i] === c) marks[i] = 'y'
    else rest[c] = (rest[c] ?? 0) + 1
  })
  ;[...guess].forEach((c, i) => {
    if (marks[i] !== 'y' && rest[c]) {
      marks[i] = 's'
      rest[c]--
    }
  })
  return marks
}

/** Klavye renkleri: her harf için şimdiye kadarki en iyi işaret */
export function keyMarks(rows: { word: string; marks: Mark[] }[]): Record<string, Mark> {
  const rank = { n: 1, s: 2, y: 3 }
  const out: Record<string, Mark> = {}
  for (const { word, marks } of rows)
    [...word].forEach((c, i) => {
      if ((out[c] ? rank[out[c]] : 0) < rank[marks[i]]) out[c] = marks[i]
    })
  return out
}

export function load<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null
  } catch {
    return null
  }
}

export function store(key: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Gizli sekmede depolama kapalı olabilir; oyun yine de çalışır.
  }
}

/** Yeni tarayıcılarda scrollTo bir Promise döndürür; useEffect'ten doğrudan döndürülürse React hata verir. */
export function scrollToTop() {
  void scrollTo(0, 0)
}
