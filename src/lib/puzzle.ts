import { shuffle } from './utils'

/** İkili bulmacası: 6x6 tablo. 0 kardan adam, 1 yılbaşı ağacı, null boş. */
export type Cell = 0 | 1 | null
export type Sign = [a: number, b: number, equal: boolean]
export interface Puzzle {
  solution: Cell[]
  givens: Cell[]
  signs: Sign[]
}

const SIZE = 6
const range = [...Array(SIZE).keys()]
const ROWS = range.map((r) => range.map((c) => r * SIZE + c))
const COLS = range.map((c) => range.map((r) => r * SIZE + c))

/** Kurala uymayan karelerin numaraları */
export function findErrors(cells: Cell[], signs: Sign[]): Set<number> {
  const bad = new Set<number>()
  for (const line of [...ROWS, ...COLS]) {
    for (const v of [0, 1] as const) {
      const same = line.filter((i) => cells[i] === v)
      if (same.length > SIZE / 2) same.forEach((i) => bad.add(i))
    }
    for (let k = 0; k <= SIZE - 3; k++) {
      const three = line.slice(k, k + 3)
      const v = cells[three[0]]
      if (v != null && three.every((i) => cells[i] === v)) three.forEach((i) => bad.add(i))
    }
  }
  for (const [a, b, equal] of signs)
    if (cells[a] != null && cells[b] != null && (cells[a] === cells[b]) !== equal) {
      bad.add(a)
      bad.add(b)
    }
  return bad
}

function fits(cells: Cell[], i: number, signs: Sign[]): boolean {
  const v = cells[i]
  const r = Math.floor(i / SIZE)
  const c = i % SIZE
  for (const [line, at] of [
    [ROWS[r], c],
    [COLS[c], r],
  ] as const) {
    if (line.filter((j) => cells[j] === v).length > SIZE / 2) return false
    for (let k = Math.max(0, at - 2); k <= Math.min(SIZE - 3, at); k++)
      if (cells[line[k]] === v && cells[line[k + 1]] === v && cells[line[k + 2]] === v) return false
  }
  return signs.every(([a, b, equal]) => (a !== i && b !== i) || cells[a] == null || cells[b] == null || (cells[a] === cells[b]) === equal)
}

/** Çözüm sayısını `max` olana kadar sayar. */
export function countSolutions(cells: Cell[], signs: Sign[], max = 2): number {
  const i = cells.indexOf(null)
  if (i < 0) return 1
  let n = 0
  for (const v of [0, 1] as const) {
    const next = [...cells]
    next[i] = v
    if (fits(next, i, signs)) n += countSolutions(next, signs, max - n)
    if (n >= max) break
  }
  return n
}

function randomSolution(cells: Cell[] = Array(SIZE * SIZE).fill(null)): Cell[] | null {
  const i = cells.indexOf(null)
  if (i < 0) return cells
  for (const v of shuffle([0, 1] as const)) {
    const next = [...cells]
    next[i] = v
    if (!fits(next, i, [])) continue
    const done = randomSolution(next)
    if (done) return done
  }
  return null
}

/** Tek çözümlü bulmaca üretir. level: 0 kolay, 1 orta, 2 zor */
export function makePuzzle(level: number): Puzzle {
  const solution = randomSolution()!
  const edges: [number, number][] = []
  solution.forEach((_, i) => {
    if (i % SIZE < SIZE - 1) edges.push([i, i + 1])
    if (i < SIZE * (SIZE - 1)) edges.push([i, i + SIZE])
  })
  const signs = shuffle(edges)
    .slice(0, 9)
    .map(([a, b]): Sign => [a, b, solution[a] === solution[b]])
  const givens = [...solution]
  const removed: number[] = []
  for (const i of shuffle([...solution.keys()])) {
    givens[i] = null
    if (countSolutions(givens, signs) > 1) givens[i] = solution[i]
    else removed.push(i)
  }
  for (const i of shuffle(removed).slice(0, [7, 3, 0][level])) givens[i] = solution[i]
  return { solution, givens, signs }
}
