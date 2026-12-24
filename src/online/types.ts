import type { OnlineGameId } from '../games/meta'
import type { Mark } from '../lib/utils'

export type Phase = 'lobby' | 'role' | 'talk' | 'vote' | 'guess' | 'set' | 'play' | 'bid' | 'sold' | 'best' | 'end'

export interface Options {
  category: string
  imposters: number
  topic: string
  tries: number
}

export interface Wallet {
  money: number
  items: { name: string; price: number }[]
}

export interface RoomPlayer {
  /** Yalnızca o telefonun ve oda sahibinin bildiği kod */
  pid: string
  name: string
  score: number
  online: boolean
  /** Son işlenen mesajın numarası; aynı mesaj iki kez gelirse atlanır */
  lastKey: number
}

export interface ImposterGame {
  category: string
  word: string
  imposters: number[]
  first: number
  ready: boolean[]
  votes: (number | null)[]
  counts: number[]
  caught: number | null
  options: string[]
  escaped: boolean
}

export interface WordGame {
  setter: number
  word: string
  guesses: string[][]
  status: ('' | 'found' | 'out')[]
  order: number[]
}

export interface AuctionGame {
  queue: string[]
  slots: number
  wallets: Wallet[]
  bid: number
  bidder: number | null
  /** Üst üste kimsenin istemediği ürün sayısı */
  passes: number
  last: { name: string; buyer: number | null; price: number } | null
  /** Kalanlar rastgele dağıtıldı */
  gifted: boolean
  votes: (number | null)[]
  counts: number[]
  winners: number[]
}

/** Odanın tamamı. Yalnızca oda sahibinin telefonunda durur. */
export interface Room {
  id: string
  secret: string
  relay: number
  /** Her yayında artar; eski görünümler atlansın diye */
  version: number
  /** Her aşamada artar; geç gelen hamleler atlansın diye */
  step: number
  seats: number
  game: OnlineGameId
  options: Options
  phase: Phase
  /** Sürenin biteceği an, süre yoksa null */
  end: number | null
  players: RoomPlayer[]
  nextSetter: number
  used: string[]
  savedAt: number
  imposter?: ImposterGame
  word?: WordGame
  auction?: AuctionGame
}

/** Bir oyuncunun görmesine izin verilen her şey */
export interface View {
  version: number
  step: number
  phase: Phase
  game: OnlineGameId
  seats: number
  options: Options
  me: number
  players: { name: string; score: number; online: boolean }[]
  /** Kalan süre (ms). Telefon saatleri farklı olabildiği için an değil süre gönderilir. */
  left?: number
  /** Kimler oy verdi (kime verdiği gizli) */
  voted?: boolean[]
  myVote?: number | null
  imposter?: {
    category: string
    first: number
    ready: boolean[]
    isImposter: boolean
    word: string | null
    caught?: number | null
    options?: string[]
    result?: { imposters: number[]; escaped: boolean; counts: number[] }
  }
  word?: {
    setter: number
    length: number
    word: string | null
    status: WordGame['status']
    /** Başkalarının satırlarında harfler boş gelir, yalnızca renkler görünür */
    rows: { word: string; marks: Mark[] }[][]
    order?: number[]
  }
  auction?: Pick<AuctionGame, 'wallets' | 'slots' | 'bid' | 'bidder' | 'last' | 'gifted'> & {
    item?: string
    result?: { winners: number[]; counts: number[] }
  }
}

export type Action =
  | { t: 'join'; name: string }
  | { t: 'hi' }
  | { t: 'off' }
  | { t: 'bye' }
  | { t: 'ready' }
  | { t: 'vote'; to: number }
  | { t: 'guess'; word: string }
  | { t: 'word'; word: string }
  | { t: 'try'; word: string }
  | { t: 'bid'; amount: number }

export type Message = Action & { pid: string; key: number; step?: number }

export type Refusal = 'full' | 'started' | 'name' | 'gone' | 'closed'

export type HostCommand = 'begin' | 'talk' | 'ballot' | 'count' | 'skipGuess' | 'endWord' | 'lobby'

export interface RoomInfo {
  game: OnlineGameId
  seats: number
  joined: number
  host: string
}
