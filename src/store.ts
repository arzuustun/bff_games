import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import type { GameId } from './games/meta'
import { sameName, shuffle } from './lib/utils'

export interface Player {
  name: string
  score: number
  /** COLORS dizisindeki sıra */
  color: number
}

export const MAX_PLAYERS = 10
export const COLORS: [background: string, text: string][] = [
  ['#c4122f', '#fff'],
  ['#1f3dd6', '#fff'],
  ['#ffd02e', '#35060f'],
  ['#17794a', '#fff'],
  ['#ff8128', '#35060f'],
  ['#4b1248', '#fff'],
  ['#8ed6f2', '#35060f'],
  ['#ff8fab', '#35060f'],
  ['#7a4a1e', '#fff'],
  ['#cbbaff', '#35060f'],
]

export type Mode = 'one' | 'net'

interface AppState {
  mode: Mode | null
  screen: 'home' | GameId
  players: Player[]
  /** Son çıkanlar; aynı kelime ve kartlar hemen tekrar gelmesin diye */
  used: string[]
  /** Kelime yazma sırası kimde */
  nextSetter: number
  myName: string
  seats: number
  setMode(mode: Mode): void
  go(screen: AppState['screen']): void
  setMyName(name: string): void
  setSeats(n: number): void
  setNextSetter(i: number): void
  addPlayers(names: string[]): void
  insertPlayer(player: Player, at: number): void
  renamePlayer(i: number, name: string): void
  movePlayer(from: number, to: number): void
  removePlayer(i: number): void
  addScore(who: number[], points: number): void
  resetScores(): void
  pick(pool: string[]): string
}

export const useApp = create<AppState>()(
  persist(
    immer((set, get) => ({
      mode: null,
      screen: 'home',
      players: [],
      used: [],
      nextSetter: 0,
      myName: '',
      seats: 5,
      setMode: (mode) => set({ mode, screen: 'home' }),
      go: (screen) => set({ screen }),
      setMyName: (myName) => set({ myName }),
      setSeats: (seats) => set({ seats }),
      setNextSetter: (nextSetter) => set({ nextSetter }),
      addPlayers: (names) =>
        set((s) => {
          for (const name of names) {
            const color = COLORS.findIndex((_, c) => !s.players.some((p) => p.color === c))
            s.players.push({ name, score: 0, color: Math.max(0, color) })
          }
          s.nextSetter = 0
        }),
      insertPlayer: (player, at) => set((s) => void s.players.splice(at, 0, player)),
      renamePlayer: (i, name) => set((s) => void (s.players[i].name = name)),
      movePlayer: (from, to) =>
        set((s) => {
          const [p] = s.players.splice(from, 1)
          s.players.splice(to, 0, p)
          s.nextSetter = 0
        }),
      removePlayer: (i) =>
        set((s) => {
          s.players.splice(i, 1)
          s.nextSetter = 0
        }),
      addScore: (who, points) => set((s) => who.forEach((i) => void (s.players[i].score += points))),
      resetScores: () => set((s) => s.players.forEach((p) => void (p.score = 0))),
      /** Havuzdan daha önce çıkmamış rastgele bir şey seçer. */
      pick: (pool) => {
        const fresh = pool.filter((x) => !get().used.includes(x))
        const [choice] = shuffle(fresh.length ? fresh : pool)
        set((s) => {
          if (!fresh.length) s.used = s.used.filter((x) => !pool.includes(x))
          s.used.push(choice)
        })
        return choice
      },
    })),
    { name: 'oik:app', version: 1 },
  ),
)

export const nameTaken = (players: { name: string }[], name: string, except = -1) =>
  players.some((p, i) => i !== except && sameName(p.name, name))
