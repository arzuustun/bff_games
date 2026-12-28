import { describe, expect, it } from 'vitest'
import { countSolutions, findErrors, makePuzzle } from '../lib/puzzle'
import { scoreGuess } from '../lib/utils'
import { CATS, SIMILAR } from '../data'
import { TOPICS, TOPIC_PACKS } from '../topics'
import { MIXED, advance, applyVerdict, command, handle, newPlayer, viewFor } from './engine'
import type { Action, Room } from './types'

const pid = (i: number) => `oyuncu${String(i).padStart(6, '0')}`
const makeRoom = (n: number, game: Room['game']): Room => ({
  id: 'oda',
  secret: '',
  relay: 0,
  version: 1,
  step: 1,
  seats: n,
  game,
  phase: 'lobby',
  end: null,
  nextSetter: 0,
  used: [],
  savedAt: 0,
  options: { category: MIXED, imposters: 1, minutes: 3, hint: true, topic: TOPICS[0], tries: 4, pass: true },
  players: [...Array(n).keys()].map((i) => newPlayer(pid(i), `Oyuncu ${i}`)),
})
let key = 1
const act = (room: Room, i: number, a: Action) => handle(room, { ...a, pid: pid(i), key: key++, step: room.step })

describe('Kelime puanlama', () => {
  it('tekrarlanan harfi fazladan işaretlemez', () => {
    expect(scoreGuess('TAPAK', 'KİTAP').join('')).toBe('snsys')
    expect(scoreGuess('KİTAP', 'KİTAP').join('')).toBe('yyyyy')
  })
})

describe('İkili', () => {
  it.each([0, 1, 2])('zorluk %i: tek çözümlü ve kurallara uygun', (level) => {
    for (let n = 0; n < 10; n++) {
      const p = makePuzzle(level)
      expect(countSolutions(p.givens, p.signs)).toBe(1)
      expect(findErrors(p.solution, p.signs).size).toBe(0)
    }
  })
})

describe('Oda', () => {
  it('dolu odayı, aynı ismi ve tanınmayan oyuncuyu geri çevirir', () => {
    const room = makeRoom(2, 'word')
    expect(act(room, 5, { t: 'join', name: 'Yeni' }).refuse).toBe('full')
    room.seats = 3
    expect(act(room, 5, { t: 'join', name: 'oyuncu 1' }).refuse).toBe('name')
    expect(act(room, 5, { t: 'hi' }).refuse).toBe('gone')
    expect(act(room, 5, { t: 'join', name: 'Yeni' }).changed).toBe(true)
  })
})

describe('Imposter', () => {
  const start = () => {
    const room = makeRoom(4, 'imposter')
    command(room, 'begin')
    return {
      room,
      bad: room.imposter!.imposters[0],
      word: room.imposter!.word,
    }
  }

  it('imposter kelimeyi, diğerleri imposterı göremez', () => {
    const { room, bad, word } = start()
    for (const phase of ['role', 'talk', 'vote'] as const) {
      room.phase = phase
      room.players.forEach((_, i) => {
        const v = viewFor(room, i)
        expect(v.imposter!.word).toBe(i === bad ? null : word)
        expect(v.imposter!.result).toBeUndefined()
        if (i === bad) expect(JSON.stringify(v)).not.toContain(`"${word}"`)
      })
    }
  })

  it.each([true, false])('imposter yalnızca yakalanmazsa puan alır (yakalandı: %s)', (caught) => {
    const { room, bad } = start()
    room.players.forEach((_, i) => act(room, i, { t: 'ready' }))
    command(room, 'ballot')
    const other = (bad + 1) % 4
    room.players.forEach((_, i) =>
      act(room, i, { t: 'vote', to: caught ? (i === bad ? other : bad) : i === other ? bad : other }),
    )
    expect(room.phase).toBe('end')
    expect(room.players.map((p) => p.score)).toEqual(room.players.map((_, i) => ((i === bad) === caught ? 0 : caught ? 1 : 2)))
  })

  it('kendine oyu ve eski adımın hamlesini saymaz', () => {
    const { room } = start()
    room.phase = 'vote'
    expect(act(room, 0, { t: 'vote', to: 0 }).changed).toBe(false)
    expect(
      handle(room, {
        t: 'vote',
        to: 1,
        pid: pid(0),
        key: key++,
        step: room.step - 1,
      }).changed,
    ).toBe(false)
  })
})

describe('Kelime Bulmaca', () => {
  it('ilk bulan 3, sonraki 2 puan alır ve kelime sızmaz', () => {
    const room = makeRoom(3, 'word')
    command(room, 'begin')
    act(room, 0, { t: 'word', word: 'KİTAP' })
    act(room, 1, { t: 'try', word: 'KALEM' })
    expect(JSON.stringify(viewFor(room, 2))).not.toMatch(/KİTAP|KALEM/)
    act(room, 2, { t: 'try', word: 'KİTAP' })
    act(room, 1, { t: 'try', word: 'KİTAP' })
    expect(room.phase).toBe('end')
    expect(room.players.map((p) => p.score)).toEqual([0, 2, 3])
  })
})

describe('Imposter benzer kelime', () => {
  it('her kelimenin kendisinden farklı bir benzeri var', () => {
    for (const w of Object.values(CATS).flat()) expect([w, !!SIMILAR[w] && SIMILAR[w] !== w]).toEqual([w, true])
  })

  it('yalnızca imposter benzer kelimeyi görür', () => {
    const room = makeRoom(3, 'imposter')
    command(room, 'begin')
    const { word, imposters } = room.imposter!
    for (let i = 0; i < 3; i++) {
      const seen = viewFor(room, i).imposter!
      const spy = imposters.includes(i)
      expect([seen.word, seen.similar]).toEqual(spy ? [null, SIMILAR[word]] : [word, undefined])
    }
  })
})

describe('Imposter ayarları', () => {
  it('süre, imposter sayısı ve ipucu uygulanır', () => {
    const room = makeRoom(5, 'imposter')
    Object.assign(room.options, { imposters: 3, minutes: 0, hint: false })
    command(room, 'begin')
    const { imposters } = room.imposter!
    expect(imposters).toHaveLength(2)
    expect(viewFor(room, imposters[0]).imposter!.similar).toBeUndefined()
    command(room, 'talk')
    expect([room.phase, room.end]).toEqual(['talk', null])
  })
})

describe('20 Dolar', () => {
  it('parası yetmeyen teklifi reddeder', () => {
    const room = makeRoom(3, 'auction')
    command(room, 'begin')
    expect(act(room, 0, { t: 'bid', amount: 18 }).changed).toBe(false)
    expect(act(room, 0, { t: 'bid', amount: 17 }).changed).toBe(true)
    expect(act(room, 1, { t: 'bid', amount: 17 }).changed).toBe(false)
  })

  it('sırayla teklif alınır, başlayan her üründe değişir', () => {
    const room = makeRoom(2, 'auction')
    command(room, 'begin')
    expect(act(room, 1, { t: 'bid', amount: 1 }).changed).toBe(false)
    act(room, 0, { t: 'bid', amount: 1 })
    expect(room.auction!.turn).toBe(1)
    act(room, 1, { t: 'bid', amount: 2 })
    act(room, 0, { t: 'pass' })
    expect(room.auction!.last).toMatchObject({ buyer: 1, price: 2 })
    advance(room, Infinity)
    expect(room.auction!.turn).toBe(1)
    act(room, 1, { t: 'pass' })
    act(room, 0, { t: 'pass' })
    expect(room.auction!.last).toMatchObject({ buyer: null })
  })

  it('"İstemiyorum" kapalıysa başlayan açmak zorunda, diğeri çekilebilir', () => {
    const room = makeRoom(2, 'auction')
    room.options.pass = false
    command(room, 'begin')
    expect(act(room, 0, { t: 'pass' }).changed).toBe(false)
    act(room, 0, { t: 'bid', amount: 1 })
    act(room, 1, { t: 'pass' })
    expect(room.auction!.last).toMatchObject({ buyer: 0, price: 1 })
    advance(room, Infinity)
    command(room, 'skipTurn')
    expect(room.auction!.bidder === 1 || room.auction!.last?.buyer === 1).toBe(true)
  })

  it('hazır konularda 20 farklı ürün var', () => {
    for (const x of TOPICS) expect([x.title, new Set(x.items).size, x.items.length]).toEqual([x.title, 20, 20])
    expect(new Set(TOPICS.map((x) => x.title)).size).toBe(TOPIC_PACKS.reduce((n, p) => n + p.topics.length, 0))
  })

  it('hakemin seçtiği kişi 3 puan alır, sıradaki ürünler önceden görünmez', () => {
    const room = makeRoom(3, 'auction')
    command(room, 'begin')
    expect(viewFor(room, 1).options.topic.items).toEqual([])
    room.phase = 'lists'
    applyVerdict(room, { winner: 2, reason: '', comments: ['', '', ''] })
    expect(room.phase).toBe('end')
    expect(room.players.map((p) => p.score)).toEqual([0, 0, 3])
  })

  it.each(['teklif', 'pas', 'zorunlu'])('her durumda listelere ulaşır (%s)', (mode) => {
    const room = makeRoom(5, 'auction')
    room.options.pass = mode !== 'zorunlu'
    command(room, 'begin')
    for (let n = 0; n < 500 && room.phase !== 'lists'; n++) {
      const g = room.auction!
      if (room.phase !== 'bid') advance(room, Infinity)
      else if (mode !== 'pas' && g.bidder == null) act(room, g.turn, { t: 'bid', amount: 1 })
      else act(room, g.turn, { t: 'pass' })
    }
    expect(room.phase).toBe('lists')
    for (const w of room.auction!.wallets) {
      expect(w.items).toHaveLength(4)
      expect(w.money + w.items.reduce((sum, x) => sum + x.price, 0)).toBe(20)
    }
  })
})

describe('Vampir Köylü', () => {
  const start = (n: number) => {
    const room = makeRoom(n, 'vampire')
    command(room, 'begin')
    room.players.forEach((_, i) => act(room, i, { t: 'ready' }))
    const roles = room.vampire!.roles
    return {
      room,
      bad: roles.indexOf('vampire'),
      doc: roles.indexOf('doctor'),
      seer: roles.indexOf('seer'),
    }
  }
  const others = (n: number, ...skip: number[]) => [...Array(n).keys()].filter((i) => !skip.includes(i))

  it('roller kişi sayısına göre dağıtılır ve gizli kalır', () => {
    for (const [n, bad, seers] of [
      [4, 1, 0],
      [5, 1, 1],
      [7, 2, 1],
      [10, 2, 1],
    ]) {
      const { room } = start(n)
      const roles = room.vampire!.roles
      expect(roles.filter((r) => r === 'vampire')).toHaveLength(bad)
      expect(roles.filter((r) => r === 'seer')).toHaveLength(seers)
      expect(room.phase).toBe('night')
      roles.forEach((role, i) => {
        const v = viewFor(room, i).vampire!
        expect(v.role).toBe(role)
        expect(v.roles).toBeUndefined()
        if (role !== 'vampire') expect(v.mates).toBeUndefined()
      })
    }
  })

  it('doktor kurtarır, falcı yalnızca bir kez bakar', () => {
    const { room, bad, doc, seer } = start(5)
    const [a, b] = others(5, bad, seer)
    act(room, bad, { t: 'night', to: a })
    act(room, seer, { t: 'night', to: bad })
    expect(act(room, seer, { t: 'night', to: b }).changed).toBe(false)
    expect(viewFor(room, seer).vampire!.seen).toEqual({
      who: bad,
      vampire: true,
    })
    act(room, doc, { t: 'night', to: a })
    for (const i of others(5, bad, seer, doc)) act(room, i, { t: 'night', to: bad })
    expect(room.phase).toBe('day')
    expect(room.vampire!.victim).toBeNull()
  })

  it('vampir asılınca köy kazanır', () => {
    const { room, bad } = start(5)
    command(room, 'skipNight')
    command(room, 'ballot')
    for (const i of others(5, bad)) act(room, i, { t: 'vote', to: bad })
    command(room, 'count')
    expect(room.phase).toBe('verdict')
    command(room, 'nextNight')
    expect(room.phase).toBe('end')
    expect(room.players.map((p) => p.score)).toEqual(room.players.map((_, i) => (i === bad ? 0 : 1)))
  })

  it('vampir sayısı köylülere eşitlenince vampirler kazanır', () => {
    const { room, bad, doc } = start(4)
    const [a, b] = others(4, bad, doc)
    for (const victim of [a, b]) {
      act(room, bad, { t: 'night', to: victim })
      command(room, 'skipNight')
      if (room.phase === 'day') {
        command(room, 'ballot')
        command(room, 'count')
        command(room, 'nextNight')
      }
    }
    expect(room.phase).toBe('end')
    expect(room.vampire!.winner).toBe('vampire')
    expect(room.players[bad].score).toBe(3)
  })
})
