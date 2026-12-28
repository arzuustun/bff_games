/** Bağlantı katmanı: MQTT, oda sahibi ve katılan telefonların durumu. */
import type { MqttClient } from 'mqtt'
import { create } from 'zustand'
import { ONLINE_MIN, type OnlineGameId } from '../games/meta'
import { aiFailure, judgeLists } from '../lib/ai'
import { clamp, load, store } from '../lib/utils'
import { MAX_PLAYERS, useApp } from '../store'
import { TOPICS } from '../topics'
import { decrypt, encrypt, importSecret, newSecret, randomId } from './crypto'
import { MIXED, advance, applyVerdict, command, handle, newPlayer, viewFor } from './engine'
import type { Action, HostCommand, Message, Options, Refusal, Room, RoomInfo, View } from './types'

declare global {
  interface Window {
    /** Testlerde yerel sunucu kullanmak için */
    OIK_RELAY?: string[]
  }
}

const RELAYS = window.OIK_RELAY ?? ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt']
const HOST_KEY = 'oik:host:4'
const GUEST_KEY = 'oik:guest'
const ROOM_AGE = 12 * 3600 * 1000

const REFUSALS: Record<Refusal, string> = {
  full: 'Oda dolu. Oda sahibinden kişi sayısını artırmasını isteyin.',
  started: 'Oyun başlamış. Tur bitip lobiye dönülünce yeniden deneyin.',
  name: 'Bu isim odada var, farklı bir isim yazın.',
  gone: 'Odadan çıkarıldınız. İsterseniz yeniden katılın.',
  closed: 'Oda kapatıldı.',
}

interface RoomState {
  role: 'host' | 'guest' | null
  view: View | null
  /** Bu telefonun saatine göre sürenin biteceği an */
  end: number
  info: RoomInfo | null
  link: string
  connected: boolean
  hostOnline: boolean
  /** Oda açılıyor */
  opening: boolean
  /** Hiçbir aktarım sunucusuna ulaşılamadı */
  failed: boolean
  joining: boolean
  /** Bu telefon odaya daha önce katılmış */
  known: boolean
  closed: boolean
  error: string
}

const EMPTY: RoomState = {
  role: null,
  view: null,
  end: 0,
  info: null,
  link: '',
  connected: false,
  hostOnline: true,
  opening: false,
  failed: false,
  joining: false,
  known: false,
  closed: false,
  error: '',
}
export const useRoom = create<RoomState>()(() => EMPTY)
const set = useRoom.setState

interface Session {
  role: 'host' | 'guest'
  id: string
  secret: string
  pid: string
  key: CryptoKey
  client?: MqttClient
  /** Şifreleme asenkron; sıra bozulmasın diye giden ve gelen mesajlar kuyruğa girer. */
  out: Promise<void>
  inbox: Promise<void>
  lastKey: number
}

let session: Session | null = null
let room: Room | null = null
let wakeLock: WakeLockSentinel | null = null

const topic = (s: Session, name: string) => `oik/${s.id}/${name}`

function publish(name: string, value: unknown, retain = false) {
  const s = session
  if (!s) return
  s.out = s.out
    .then(async () => {
      const text = value == null ? '' : await encrypt(s.key, value)
      s.client?.publish(topic(s, name), text, {
        qos: 1,
        retain,
        properties: retain && text ? { messageExpiryInterval: ROOM_AGE / 1000 } : undefined,
      })
    })
    .catch(console.error)
}

function takeView(view: View) {
  set({ view, end: view.left != null ? Date.now() + view.left : 0 })
}

/** Oda sahibi: herkese kendi görünümünü gönder. */
function broadcast() {
  if (!room) return
  room.version++
  room.savedAt = Date.now()
  store(HOST_KEY, room)
  for (const [i, p] of room.players.entries()) if (i > 0) publish(`p/${p.pid}`, viewFor(room, i), true)
  publish(
    'info',
    { game: room.game, seats: room.seats, joined: room.players.length, host: room.players[0].name } satisfies RoomInfo,
    true,
  )
  takeView(viewFor(room, 0))
}

function receive(m: Message) {
  if (!room) return
  if (m.t === 'look') return broadcast()
  const { changed, refuse } = handle(room, m)
  if (refuse) publish(`p/${m.pid}`, { refuse })
  if (changed) broadcast()
}

export function send(action: Action) {
  const s = session
  if (!s) return
  s.lastKey = Math.max(Date.now(), s.lastKey + 1)
  const m: Message = { ...action, pid: s.pid, key: s.lastKey, step: useRoom.getState().view?.step }
  if (s.role === 'host') receive(m)
  else publish('host', m)
}

/**
 * Katılan telefon oda bilgisini oda sahibinden kendisi de ister: bazı sunucular saklanan mesajı iletmiyor,
 * oda sahibinin telefonu da o an arka planda (linki gönderirken) olabilir.
 */
function look(s: Session) {
  if (session !== s || useRoom.getState().info) return
  if (s.client?.connected) send({ t: 'look' })
  setTimeout(() => look(s), 3000)
}

/** Katılan telefon: odadan gelen mesaj */
function hear(s: Session, name: string, data: unknown) {
  if (name === 'status') return set({ hostOnline: (data as { on: boolean }).on })
  if (name === 'info') return set({ info: data as RoomInfo })
  const msg = data as View | { refuse: Refusal }
  if ('refuse' in msg) {
    set({ joining: false, error: REFUSALS[msg.refuse] })
    if (msg.refuse === 'gone' || msg.refuse === 'closed') {
      store(GUEST_KEY, null)
      set({ known: false, view: null, closed: msg.refuse === 'closed' })
    }
    return
  }
  if (msg.version < (useRoom.getState().view?.version ?? 0)) return
  takeView(msg)
  set({ joining: false, known: true, error: '' })
  store(GUEST_KEY, { id: s.id, pid: s.pid })
  if (!msg.players[msg.me].online) send({ t: 'hi' })
}

/** Sunucuya bağlanır. giveUp: 9 saniyede bağlanamazsa vazgeç (yeni oda açarken sıradaki sunucu denenir). */
async function connect(s: Session, relay: number, giveUp: boolean): Promise<boolean> {
  const { default: mqtt } = await import('mqtt')
  const isHost = s.role === 'host'
  const will = {
    topic: topic(s, isHost ? 'status' : 'host'),
    payload: await encrypt(s.key, isHost ? { on: false } : { t: 'off', pid: s.pid }),
    qos: 1 as const,
    retain: isHost,
  }
  if (session !== s) return false
  return new Promise((resolve) => {
    const client = mqtt.connect(RELAYS[relay], {
      protocolVersion: 5,
      clientId: `oik${randomId(14)}`,
      clean: true,
      keepalive: 20,
      reconnectPeriod: 2000,
      connectTimeout: 8000,
      will,
    })
    s.client = client
    const timer = setTimeout(() => {
      if (giveUp) client.end(true)
      resolve(!giveUp)
    }, 9000)
    client.on('connect', () => {
      clearTimeout(timer)
      const topics = isHost ? ['host', 'status'] : ['status', 'info', `p/${s.pid}`]
      client.subscribe(
        topics.map((x) => topic(s, x)),
        { qos: 1 },
        () => {
          if (session !== s) return
          if (isHost) {
            publish('status', { on: true }, true)
            broadcast()
          } else if (useRoom.getState().known) send({ t: 'hi' })
          else send({ t: 'look' })
        },
      )
      if (session === s) set({ connected: true })
      resolve(true)
    })
    client.on('close', () => session === s && set({ connected: false }))
    client.on('error', () => {}) // mqtt.js kendisi yeniden dener
    client.on('message', (path, payload) => {
      const text = payload.toString()
      if (!text) return
      s.inbox = s.inbox
        .then(async () => {
          const data = await decrypt(s.key, text)
          if (session !== s) return
          const name = path.slice(topic(s, '').length)
          if (!isHost) hear(s, name, data)
          else if (name === 'host') receive(data as Message)
          else if (!(data as { on: boolean }).on) publish('status', { on: true }, true) // eski "çevrimdışı" notunu düzelt
        })
        .catch(() => {}) // çözülemeyen mesaj bizim odadan değildir
    })
  })
}

async function open(role: Session['role'], id: string, secret: string, pid: string): Promise<Session> {
  const s: Session = {
    role,
    id,
    secret,
    pid,
    key: await importSecret(secret),
    out: Promise.resolve(),
    inbox: Promise.resolve(),
    lastKey: 0,
  }
  session = s
  void keepAwake()
  return s
}

const linkFor = (r: Room) => `${location.origin}${location.pathname}#oda-${r.relay}-${r.id}-${r.secret}`

export const canHost = () => !!window.crypto?.subtle

export async function createRoom(game: OnlineGameId) {
  const { myName, seats } = useApp.getState()
  room = {
    id: randomId(10),
    secret: newSecret(),
    relay: 0,
    version: Date.now(),
    step: 1,
    seats,
    game,
    options: { category: MIXED, imposters: 1, minutes: 3, hint: true, topic: TOPICS[0], tries: 5, pass: true },
    phase: 'lobby',
    end: null,
    players: [newPlayer(randomId(12), myName.trim())],
    nextSetter: 0,
    used: [],
    savedAt: Date.now(),
  }
  const r = room
  set({ ...EMPTY, role: 'host', opening: true, view: viewFor(r, 0) })
  const s = await open('host', r.id, r.secret, r.players[0].pid)
  for (let relay = 0; relay < RELAYS.length; relay++) {
    if (session !== s) return
    r.relay = relay
    if (await connect(s, relay, true)) {
      if (session !== s) return
      history.replaceState(null, '', linkFor(r))
      set({ opening: false, link: linkFor(r) })
      return
    }
  }
  if (session === s) set({ opening: false, failed: true })
}

export function savedRoom(): Room | null {
  const r = load<Room>(HOST_KEY)
  return r && Date.now() - r.savedAt < ROOM_AGE ? r : null
}
export const forgetRoom = () => store(HOST_KEY, null)

export async function resumeRoom(r: Room) {
  room = r
  if (r.auction) r.auction.judging = false // sayfa yenilendi, yarım kalan karar gelmeyecek
  history.replaceState(null, '', linkFor(r))
  set({ ...EMPTY, role: 'host', link: linkFor(r), view: viewFor(r, 0) })
  const s = await open('host', r.id, r.secret, r.players[0].pid)
  await connect(s, r.relay, false)
}

async function enterRoom(relay: number, id: string, secret: string) {
  const old = load<{ id: string; pid: string }>(GUEST_KEY)
  const known = old?.id === id
  set({ ...EMPTY, role: 'guest', known })
  try {
    const s = await open('guest', id, secret, known ? old.pid : randomId(12))
    await connect(s, relay, false)
    setTimeout(() => look(s), 3000)
  } catch {
    set({ error: 'Bu link eksik ya da bozuk. Linki yeniden isteyin.' })
  }
}

export function join(name: string) {
  const s = session
  set({ joining: true, error: '' })
  send({ t: 'join', name })
  setTimeout(() => {
    if (session === s && useRoom.getState().joining)
      set({ joining: false, error: 'Oda sahibinden yanıt gelmedi. Uygulaması açık mı? Yeniden dene.' })
  }, 9000)
}

/** Odadan çıkar; oda sahibiyse odayı herkes için kapatır. */
export function leave() {
  if (session?.role === 'host' && room && !useRoom.getState().failed) {
    room.players.slice(1).forEach((p) => dismiss(p.pid, 'closed'))
    publish('info', null, true)
    publish('status', null, true)
  } else if (useRoom.getState().view) send({ t: 'bye' })
  if (session?.role === 'host') store(HOST_KEY, null)
  else store(GUEST_KEY, null)
  const s = session
  session = room = null
  void s?.out.then(() => s.client?.end())
  void wakeLock?.release()
  history.replaceState(null, '', location.pathname)
  set(EMPTY)
}

function dismiss(pid: string, refuse: Refusal) {
  publish(`p/${pid}`, null, true)
  publish(`p/${pid}`, { refuse })
}

/** Oda sahibinin odada yaptığı değişiklikler */
function change(edit: (r: Room) => void) {
  if (!room) return
  edit(room)
  broadcast()
}
export const run = (c: HostCommand) => change((r) => command(r, c))

/** Oda sahibinin telefonu hakemi çağırır, resimler geldikçe herkese gönderir. */
export async function callJudge() {
  const r = room
  const g = r?.auction
  if (!r || !g || r.phase !== 'lists' || g.judging) return
  const live = () => room === r && r.auction === g && r.phase === 'lists'
  g.judging = true
  g.failure = null
  broadcast()
  try {
    const lists = g.wallets.map((w) => w.items.map((x) => x.name))
    const verdict = await judgeLists(r.options.topic, lists, (i, url) => {
      if (!live()) return
      g.pictures[i] = url
      broadcast()
    })
    if (!live()) return
    applyVerdict(r, verdict)
  } catch (e) {
    if (!live()) return
    g.judging = false
    g.failure = aiFailure(e)
  }
  broadcast()
}

export const setGame = (game: OnlineGameId) =>
  change((r) => {
    r.game = game
    // Yoksa oda dolu görünür ama oyun başlamaz.
    r.seats = Math.max(r.seats, ONLINE_MIN[game])
  })
export const setOption = <K extends keyof Options>(key: K, value: Options[K]) => change((r) => void (r.options[key] = value))
export const changeSeats = (d: number) =>
  change((r) => void (r.seats = clamp(r.seats + d, Math.max(ONLINE_MIN[r.game], r.players.length), MAX_PLAYERS)))
export const kick = (i: number) =>
  change((r) => {
    const [p] = r.players.splice(i, 1)
    dismiss(p.pid, 'gone')
  })

async function keepAwake() {
  try {
    if (!session || wakeLock || document.visibilityState !== 'visible') return
    wakeLock = await navigator.wakeLock.request('screen')
    wakeLock.addEventListener('release', () => (wakeLock = null))
  } catch {
    // Desteklenmiyorsa ekran normal süresinde kapanır.
  }
}

/** Adresteki davet linkini açar. Link yoksa false döner. */
function openLink(): boolean {
  const m = /^#oda-(\d)-([a-z0-9]{10})-([\w-]{22})$/.exec(location.hash)
  if (!m) return false
  const [, relay, id, secret] = m
  if (session?.id === id) return true
  session?.client?.end(true)
  session = room = null
  const mine = savedRoom()
  if (mine?.id === id) void resumeRoom(mine)
  else void enterRoom(Number(relay) % RELAYS.length, id, secret)
  return true
}

export function startRooms() {
  openLink()
  addEventListener('hashchange', openLink)
  setInterval(() => {
    if (session?.role === 'host' && room && advance(room)) broadcast()
  }, 250)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !session) return
    void keepAwake()
    if (session.client && !session.client.connected) session.client.reconnect()
    else if (session.role === 'guest' && useRoom.getState().known) send({ t: 'hi' })
  })
}
