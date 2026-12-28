import type { OnlineGameId } from '../games/meta'
import type { Wallet } from '../games/AuctionParts'
import type { AiFailure, Verdict } from '../lib/ai'
import type { Mark } from '../lib/utils'
import type { Role, Winner } from '../lib/vampire'
import type { Topic } from '../topics'

export type Phase =
  | 'lobby'
  | 'role'
  | 'talk'
  | 'vote'
  | 'set'
  | 'play'
  | 'bid'
  | 'sold'
  | 'lists'
  | 'best'
  | 'night'
  | 'day'
  | 'hang'
  | 'verdict'
  | 'end'

export interface Options {
  category: string
  imposters: number
  /** Imposter konuşma süresi, dakika; 0 süresiz */
  minutes: number
  /** Imposter'a benzer bir kelime ipucu olarak verilsin mi? */
  hint: boolean
  topic: Topic
  tries: number
  /** 20 Dolar: "İstemiyorum" denebilsin mi? Denemezse her ürünü başlayan en az 1 dolarla açar. */
  pass: boolean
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
  /** Bu ürünü ilk soran; her üründe sıradaki kişiye geçer */
  starter: number
  /** Teklif sırası kimde */
  turn: number
  /** Bu üründen çekilenler */
  out: boolean[]
  /** Üst üste kimsenin istemediği ürün sayısı */
  passes: number
  last: { name: string; buyer: number | null; price: number } | null
  /** Kalanlar rastgele dağıtıldı */
  gifted: boolean
  votes: (number | null)[]
  counts: number[]
  winners: number[]
  /** AI hakem çalışıyor */
  judging: boolean
  failure: AiFailure | null
  pictures: (string | null)[]
  verdict: Verdict | null
}

export interface VampireGame {
  roles: Role[]
  alive: boolean[]
  ready: boolean[]
  night: number
  picks: (number | null)[]
  /** Gece ölen */
  victim: number | null
  /** Falcının son baktığı kişi */
  seen: number | null
  /** -1: kimseyi asma */
  votes: (number | null)[]
  hanged: number | null
  winner: Winner | null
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
  vampire?: VampireGame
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
    /** Yalnızca imposter'a: asıl kelimeye benzeyen başka bir kelime */
    similar?: string
    caught?: number | null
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
  auction?: Pick<
    AuctionGame,
    | 'wallets'
    | 'slots'
    | 'bid'
    | 'bidder'
    | 'starter'
    | 'turn'
    | 'out'
    | 'last'
    | 'gifted'
    | 'judging'
    | 'failure'
    | 'pictures'
    | 'verdict'
  > & {
    item?: string
    result?: { winners: number[]; counts: number[] }
  }
  vampire?: {
    role: Role
    alive: boolean[]
    ready: boolean[]
    night: number
    victim: number | null
    hanged: number | null
    winner: Winner | null
    /** Gece: kimler seçim yaptı (herkes seçtiği için rol ele vermez) */
    acted?: boolean[]
    myPick?: number | null
    targets?: number[]
    /** Yalnızca vampirlere */
    mates?: { who: number; pick: number | null }[]
    /** Yalnızca falcıya */
    seen?: { who: number; vampire: boolean }
    hangedWasVampire?: boolean
    roles?: Role[]
  }
}

export type Action =
  | { t: 'join'; name: string }
  | { t: 'look' }
  | { t: 'hi' }
  | { t: 'off' }
  | { t: 'bye' }
  | { t: 'ready' }
  | { t: 'vote'; to: number }
  | { t: 'word'; word: string }
  | { t: 'try'; word: string }
  | { t: 'bid'; amount: number }
  | { t: 'pass' }
  | { t: 'night'; to: number }

export type Message = Action & { pid: string; key: number; step?: number }

export type Refusal = 'full' | 'started' | 'name' | 'gone' | 'closed'

export type HostCommand =
  'begin' | 'talk' | 'ballot' | 'count' | 'endWord' | 'tableVote' | 'skipTurn' | 'skipNight' | 'nextNight' | 'lobby'

export interface RoomInfo {
  game: OnlineGameId
  seats: number
  joined: number
  host: string
}
