/**
 * Oda kuralları. Ağdan ve React'ten bağımsızdır: odayı alır, değiştirir.
 * İleride ASP.NET Core sunucusuna taşınacak kısım burasıdır.
 */
import type { Wallet } from '../games/AuctionParts'
import type { Verdict } from '../lib/ai'
import { CATS, SIMILAR } from '../data'
import { isLetters, random, sameName, scoreGuess, shuffle } from '../lib/utils'
import { dealRoles, nightTargets, resolveNight, topPicks, winnerOf, winners } from '../lib/vampire'
import { TOPICS } from '../topics'
import type { HostCommand, Message, Phase, Refusal, Room, View } from './types'

export const MIXED = 'Karışık'
const TALK_MS = 180_000
const SOLD_MS = 2_500

const indexes = (room: Room) => [...room.players.keys()]
const addScore = (room: Room, who: number[], points: number) => who.forEach((i) => (room.players[i].score += points))
const slotsLeft = (slots: number, w: Wallet) => slots - w.items.length

/** Boş kalan her hak için en az 1 dolar ayrılır. */
export const maxBid = (slots: number, w: Wallet) => (slotsLeft(slots, w) ? w.money - slotsLeft(slots, w) + 1 : 0)

function enter(room: Room, phase: Phase, ms?: number) {
  room.phase = phase
  room.step++
  room.end = ms ? Date.now() + ms : null
}

function pick(room: Room, pool: string[]): string {
  let fresh = pool.filter((x) => !room.used.includes(x))
  if (!fresh.length) {
    room.used = room.used.filter((x) => !pool.includes(x))
    fresh = pool
  }
  const choice = fresh[random(fresh.length)]
  room.used.push(choice)
  return choice
}

export const newPlayer = (pid: string, name: string) => ({
  pid,
  name,
  score: 0,
  online: true,
  lastKey: 0,
})

/** Bir telefondan gelen mesajı işler. changed: herkese yeni görünüm gönderilmeli. */
export function handle(room: Room, m: Message): { changed: boolean; refuse?: Refusal } {
  const same = { changed: false }
  const i = room.players.findIndex((p) => p.pid === m.pid)
  const p = room.players[i]

  if (m.t === 'join') {
    const name = String(m.name ?? '')
      .trim()
      .slice(0, 16)
    if (!name || !/^[a-z0-9]{12}$/.test(m.pid)) return same
    if (p) p.online = true
    else {
      if (room.phase !== 'lobby') return { changed: false, refuse: 'started' }
      if (room.players.length >= room.seats) return { changed: false, refuse: 'full' }
      if (room.players.some((x) => sameName(x.name, name))) return { changed: false, refuse: 'name' }
      room.players.push(newPlayer(m.pid, name))
    }
    return { changed: true }
  }

  if (!p) return m.t === 'hi' ? { changed: false, refuse: 'gone' } : same
  if (m.t === 'off') {
    p.online = false
    return { changed: true }
  }
  if (m.t === 'bye') {
    if (room.phase === 'lobby' && i > 0) room.players.splice(i, 1)
    else p.online = false
    return { changed: true }
  }
  p.online = true
  if (m.t === 'hi') return { changed: true }
  if (m.key <= p.lastKey || m.step !== room.step) return same
  p.lastKey = m.key
  return { changed: play(room, i, m) }
}

/** Oyun hamleleri. Geçersiz hamle hiçbir şeyi değiştirmez. */
function play(room: Room, i: number, m: Message): boolean {
  const { imposter, word, auction, vampire } = room
  switch (m.t) {
    case 'ready':
      if (room.phase === 'role' && vampire) {
        vampire.ready[i] = true
        if (vampire.ready.every(Boolean)) beginNight(room)
        return true
      }
      if (room.phase !== 'role' || !imposter) return false
      imposter.ready[i] = true
      if (imposter.ready.every(Boolean)) enter(room, 'talk', TALK_MS)
      return true
    case 'night':
      if (room.phase !== 'night' || !vampire?.alive[i] || vampire.picks[i] != null) return false
      if (!nightTargets(vampire.roles, vampire.alive, i).includes(m.to)) return false
      vampire.picks[i] = m.to
      if (vampire.roles[i] === 'seer') vampire.seen = m.to
      if (vampire.alive.every((a, k) => !a || vampire.picks[k] != null)) endNight(room)
      return true
    case 'vote': {
      if (room.phase === 'hang') {
        if (!vampire?.alive[i] || (m.to !== -1 && (m.to === i || !vampire.alive[m.to]))) return false
        vampire.votes[i] = m.to
        if (vampire.alive.every((a, k) => !a || vampire.votes[k] != null)) countHang(room)
        return true
      }
      const votes = room.phase === 'vote' ? imposter?.votes : room.phase === 'best' ? auction?.votes : undefined
      if (!votes || m.to === i || !room.players[m.to]) return false
      votes[i] = m.to
      if (votes.every((v) => v != null)) countVotes(room)
      return true
    }
    case 'guess':
      if (room.phase !== 'guess' || !imposter || i !== imposter.caught || !imposter.options.includes(m.word)) return false
      endImposter(room, m.word === imposter.word)
      return true
    case 'word':
      if (room.phase !== 'set' || !word || i !== word.setter) return false
      if (typeof m.word !== 'string' || m.word.length < 4 || m.word.length > 7 || !isLetters(m.word)) return false
      word.word = m.word
      enter(room, 'play')
      return true
    case 'try':
      if (room.phase !== 'play' || !word || i === word.setter || word.status[i]) return false
      if (typeof m.word !== 'string' || m.word.length !== word.word.length || !isLetters(m.word)) return false
      word.guesses[i].push(m.word)
      if (m.word === word.word) {
        word.status[i] = 'found'
        word.order.push(i)
      } else if (word.guesses[i].length >= room.options.tries) word.status[i] = 'out'
      if (indexes(room).every((x) => x === word.setter || word.status[x])) endWord(room)
      return true
    case 'bid':
      if (room.phase !== 'bid' || !auction || auction.turn !== i) return false
      if (!Number.isInteger(m.amount) || m.amount <= auction.bid || m.amount > maxBid(auction.slots, auction.wallets[i]))
        return false
      auction.bid = m.amount
      auction.bidder = i
      nextTurn(room)
      return true
    case 'pass':
      if (room.phase !== 'bid' || !auction || auction.turn !== i) return false
      // "İstemiyorum" kapalıysa ürünü başlayan açmak zorunda.
      if (auction.bidder == null && !room.options.pass) return false
      auction.out[i] = true
      nextTurn(room)
      return true
    default:
      return false
  }
}

/** Oda sahibinin düğmeleri */
export function command(room: Room, c: HostCommand) {
  switch (c) {
    case 'begin':
      room.imposter = room.word = room.auction = room.vampire = undefined
      if (room.game === 'imposter') beginImposter(room)
      else if (room.game === 'vampire') beginVampire(room)
      else if (room.game === 'word') beginWord(room)
      else beginAuction(room)
      break
    case 'talk':
      if (room.phase !== 'role') break
      if (room.vampire) beginNight(room)
      else enter(room, 'talk', TALK_MS)
      break
    case 'ballot':
      if (room.phase === 'talk') enter(room, 'vote')
      else if (room.phase === 'day') enter(room, 'hang')
      break
    case 'count':
      if (room.phase === 'vote' || room.phase === 'best') countVotes(room)
      else if (room.phase === 'hang') countHang(room)
      break
    case 'skipNight':
      if (room.phase === 'night') endNight(room)
      break
    case 'nextNight':
      if (room.phase !== 'verdict') break
      if (room.vampire!.winner) enter(room, 'end')
      else {
        room.vampire!.night++
        beginNight(room)
      }
      break
    case 'skipGuess':
      if (room.phase === 'guess') endImposter(room, false)
      break
    case 'endWord':
      if (room.phase === 'play') endWord(room)
      break
    case 'tableVote':
      if (room.phase === 'lists' && !room.auction!.judging) enter(room, 'best')
      break
    case 'skipTurn': {
      // Sıradaki oyuncu yanıt veremiyorsa oyun tıkanmasın.
      const g = room.auction
      if (room.phase !== 'bid' || !g) break
      if (g.bidder == null && !room.options.pass) {
        g.bid = 1
        g.bidder = g.turn
      } else g.out[g.turn] = true
      nextTurn(room)
      break
    }
    case 'lobby':
      room.imposter = room.word = room.auction = room.vampire = undefined
      enter(room, 'lobby')
  }
}

function beginImposter(room: Room) {
  const category = room.options.category === MIXED ? shuffle(Object.keys(CATS))[0] : room.options.category
  const ids = indexes(room)
  room.imposter = {
    category,
    word: pick(room, CATS[category]),
    imposters: shuffle(ids).slice(0, ids.length > 5 ? room.options.imposters : 1),
    first: random(ids.length),
    ready: ids.map(() => false),
    votes: ids.map(() => null),
    counts: [],
    caught: null,
    options: [],
    escaped: false,
  }
  enter(room, 'role')
}

function beginVampire(room: Room) {
  const roles = dealRoles(room.players.length)
  const none = () => roles.map(() => null)
  room.vampire = {
    roles,
    alive: roles.map(() => true),
    ready: roles.map(() => false),
    night: 1,
    picks: none(),
    victim: null,
    seen: null,
    votes: none(),
    hanged: null,
    winner: null,
  }
  enter(room, 'role')
}

function beginNight(room: Room) {
  const g = room.vampire!
  g.picks = g.roles.map(() => null)
  g.votes = g.roles.map(() => null)
  g.victim = g.seen = g.hanged = null
  enter(room, 'night')
}

/** Biri öldükten sonra oyun bitti mi? Bittiyse puanları yazar. */
function kill(room: Room, who: number | null) {
  const g = room.vampire!
  if (who != null) g.alive[who] = false
  g.winner = winnerOf(g.roles, g.alive)
  if (!g.winner) return
  const win = winners(g.roles, g.winner)
  addScore(room, win.who, win.points)
}

function endNight(room: Room) {
  const g = room.vampire!
  g.victim = resolveNight(g.roles, g.alive, g.picks)
  kill(room, g.victim)
  enter(room, g.winner ? 'end' : 'day')
}

function countHang(room: Room) {
  const g = room.vampire!
  const top = topPicks(g.votes.filter((v, i): v is number => v != null && g.alive[i]))
  // Eşitlikte ya da "kimse" çoğunluktaysa kimse asılmaz.
  g.hanged = top.length === 1 && top[0] >= 0 ? top[0] : null
  kill(room, g.hanged)
  enter(room, 'verdict')
}

function countVotes(room: Room) {
  const g = room.phase === 'best' ? room.auction! : room.imposter!
  g.counts = indexes(room).map((i) => g.votes.filter((v) => v === i).length)
  const most = Math.max(...g.counts)
  const top = indexes(room).filter((i) => most > 0 && g.counts[i] === most)
  if (room.phase === 'best') {
    room.auction!.winners = top
    addScore(room, top, 3)
    enter(room, 'end')
    return
  }
  const game = room.imposter!
  // Eşitlikte kimse yakalanmaz.
  game.caught = top.length === 1 ? top[0] : null
  if (game.caught != null && game.imposters.includes(game.caught)) {
    game.options = shuffle([
      game.word,
      ...shuffle(CATS[game.category].filter((w) => w !== game.word && w !== SIMILAR[game.word])).slice(0, 7),
    ])
    enter(room, 'guess')
  } else endImposter(room, true)
}

function endImposter(room: Room, escaped: boolean) {
  const g = room.imposter!
  g.escaped = escaped
  if (escaped) addScore(room, g.imposters, 2)
  else
    addScore(
      room,
      indexes(room).filter((i) => !g.imposters.includes(i)),
      1,
    )
  enter(room, 'end')
}

function beginWord(room: Room) {
  const setter = room.nextSetter % room.players.length
  room.nextSetter = setter + 1
  room.word = {
    setter,
    word: '',
    guesses: room.players.map(() => []),
    status: room.players.map(() => ''),
    order: [],
  }
  enter(room, 'set')
}

function endWord(room: Room) {
  const { order, setter } = room.word!
  order.forEach((i, k) => addScore(room, [i], k === 0 ? 3 : 2))
  if (!order.length) addScore(room, [setter], 3)
  enter(room, 'end')
}

function beginAuction(room: Room) {
  // Kısa bir özel liste kalabalık odaya yetmezse hazır konuya dön.
  if (room.options.topic.items.length < room.players.length) room.options.topic = TOPICS[0]
  const queue = shuffle(room.options.topic.items)
  room.auction = {
    queue,
    slots: Math.min(4, Math.floor(queue.length / room.players.length)),
    wallets: room.players.map(() => ({ money: 20, items: [] })),
    bid: 0,
    bidder: null,
    starter: -1,
    turn: 0,
    out: [],
    passes: 0,
    last: null,
    gifted: false,
    votes: room.players.map(() => null),
    counts: [],
    winners: [],
    judging: false,
    failure: null,
    pictures: room.players.map(() => null),
    verdict: null,
  }
  openLot(room)
}

/** from'dan sonraki, koşulu sağlayan ilk oyuncu (kendisi en son denenir) */
const after = (room: Room, from: number, ok: (i: number) => boolean) =>
  indexes(room)
    .map((k) => (from + 1 + k) % room.players.length)
    .find(ok)

/** Yeni ürün: başlama sırası listesinde yeri olan bir sonraki kişiye geçer. */
function openLot(room: Room) {
  const g = room.auction!
  g.bid = 0
  g.bidder = null
  g.out = room.players.map(() => false)
  g.starter = g.turn = after(room, g.starter, (i) => slotsLeft(g.slots, g.wallets[i]) > 0)!
  enter(room, 'bid')
}

/** Sırayı artırabilecek bir sonraki kişiye verir; kimse kalmadıysa ürünü kapatır. */
function nextTurn(room: Room) {
  const g = room.auction!
  const next = after(room, g.turn, (i) => i !== g.bidder && !g.out[i] && maxBid(g.slots, g.wallets[i]) > g.bid)
  if (next == null) closeLot(room)
  else g.turn = next
}

/** Süresi dolan açık artırma adımını ilerletir. Bir şey değiştiyse true döner. */
export function advance(room: Room, now = Date.now()): boolean {
  const g = room.auction
  if (!g || room.end == null || room.end > now) return false
  if (room.phase !== 'sold') return false
  if (g.wallets.every((w) => !slotsLeft(g.slots, w))) enter(room, 'lists')
  else openLot(room)
  return true
}

function closeLot(room: Room) {
  const g = room.auction!
  const name = g.queue.shift()!
  if (g.bidder != null) {
    const w = g.wallets[g.bidder]
    w.items.push({ name, price: g.bid })
    w.money -= g.bid
    g.passes = 0
    g.last = { name, buyer: g.bidder, price: g.bid }
  } else {
    g.queue.push(name)
    g.passes++
    g.last = { name, buyer: null, price: 0 }
    if (g.passes >= g.queue.length) {
      // Bütün ürünler geçildi: kalanları dağıt ki oyun bitebilsin.
      for (const w of g.wallets)
        while (slotsLeft(g.slots, w)) {
          w.items.push({ name: g.queue.shift()!, price: 1 })
          w.money--
        }
      g.gifted = true
      enter(room, 'lists')
      return
    }
  }
  enter(room, 'sold', SOLD_MS)
}

/** AI hakemin kararını uygular. */
export function applyVerdict(room: Room, verdict: Verdict) {
  const g = room.auction!
  g.judging = false
  g.verdict = verdict
  g.winners = [verdict.winner]
  addScore(room, g.winners, 3)
  enter(room, 'end')
}

/** Oyuncu i'nin görmesine izin verilen bilgiler. Gizli kelime buradan sızmamalı. */
export function viewFor(room: Room, i: number): View {
  const { phase, imposter, word, auction } = room
  const view: View = {
    version: room.version,
    step: room.step,
    phase,
    game: room.game,
    seats: room.seats,
    // Çıkacak ürünler önceden görünmesin
    options: { ...room.options, topic: { ...room.options.topic, items: [] } },
    me: i,
    players: room.players.map(({ name, score, online }) => ({
      name,
      score,
      online,
    })),
  }
  if (room.end != null) view.left = Math.max(0, room.end - Date.now())
  const over = phase === 'end'

  if (phase === 'vote' || phase === 'best') {
    const { votes } = phase === 'vote' ? imposter! : auction!
    view.voted = votes.map((v) => v != null)
    view.myVote = votes[i]
  }
  if (imposter) {
    const isImposter = imposter.imposters.includes(i)
    view.imposter = {
      category: imposter.category,
      first: imposter.first,
      ready: imposter.ready,
      isImposter,
      word: isImposter && !over ? null : imposter.word,
    }
    if (isImposter) view.imposter.similar = SIMILAR[imposter.word]
    if (phase === 'guess' || over) view.imposter.caught = imposter.caught
    if (phase === 'guess' && i === imposter.caught) view.imposter.options = imposter.options
    if (over)
      view.imposter.result = {
        imposters: imposter.imposters,
        escaped: imposter.escaped,
        counts: imposter.counts,
      }
  }
  if (room.vampire) {
    const g = room.vampire
    const role = g.roles[i]
    const v: NonNullable<View['vampire']> = {
      role,
      alive: g.alive,
      ready: g.ready,
      night: g.night,
      victim: phase === 'night' ? null : g.victim,
      hanged: g.hanged,
      winner: phase === 'verdict' || over ? g.winner : null,
    }
    if (role === 'vampire')
      v.mates = g.roles.flatMap((r, k) => (r === 'vampire' && k !== i ? [{ who: k, pick: g.picks[k] }] : []))
    if (role === 'seer' && g.seen != null) v.seen = { who: g.seen, vampire: g.roles[g.seen] === 'vampire' }
    if (phase === 'night') {
      v.acted = g.alive.map((a, k) => !a || g.picks[k] != null)
      v.myPick = g.picks[i]
      v.targets = g.alive[i] ? nightTargets(g.roles, g.alive, i) : []
    }
    if (phase === 'hang') {
      view.voted = g.alive.map((a, k) => !a || g.votes[k] != null)
      view.myVote = g.votes[i]
    }
    if (phase === 'verdict' && g.hanged != null) v.hangedWasVampire = g.roles[g.hanged] === 'vampire'
    if (over) v.roles = g.roles
    view.vampire = v
  }
  if (word) {
    const open = over || i === word.setter
    view.word = {
      setter: word.setter,
      length: word.word.length,
      word: open ? word.word : null,
      status: word.status,
      rows: word.guesses.map((list, k) =>
        list.map((w) => ({
          word: open || k === i ? w : '',
          marks: scoreGuess(w, word.word),
        })),
      ),
    }
    if (over) view.word.order = word.order
  }
  if (auction) {
    const { wallets, slots, bid, bidder, starter, turn, out, last, gifted, judging, failure, pictures, verdict } = auction
    view.auction = {
      wallets,
      slots,
      bid,
      bidder,
      starter,
      turn,
      out,
      last,
      gifted,
      judging,
      failure,
      pictures,
      verdict,
    }
    if (phase === 'bid') view.auction.item = auction.queue[0]
    if (over)
      view.auction.result = {
        winners: auction.winners,
        counts: auction.counts,
      }
  }
  return view
}
