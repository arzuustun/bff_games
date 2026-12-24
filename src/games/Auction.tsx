import { useEffect, useRef, useState } from 'react'
import { type AiFailure, type Verdict, aiFailure, judgeLists } from '../lib/ai'
import { useGame } from '../lib/hooks'
import { clamp, cx, shuffle } from '../lib/utils'
import { useApp } from '../store'
import type { Topic } from '../topics'
import { Btn, Ghost, Go, Panel, RoundEnd, Stepper, TopBar } from '../ui'
import { JudgeButtons, ListCards, TopicPicker, type Wallet } from './AuctionParts'

interface State {
  phase: 'setup' | 'sale' | 'lists' | 'vote' | 'end'
  topic: Topic
  queue: string[]
  slots: number
  wallets: Wallet[]
  price: number
  buyer: number | null
  votes: number[]
  winners: number[]
  /** AI'ın çizdiği resimlerin adresleri */
  pictures: (string | null)[]
  verdict: Verdict | null
  /** Son satıştan önceki hali, geri almak için */
  undo: Pick<State, 'queue' | 'wallets'> | null
}

const initial = (): State => ({
  phase: 'setup',
  topic: { title: '', goal: '', items: [] },
  queue: [],
  slots: 4,
  wallets: [],
  price: 1,
  buyer: null,
  votes: [],
  winners: [],
  pictures: [],
  verdict: null,
  undo: null,
})

export default function Auction() {
  const { players, addScore } = useApp()
  const [g, update] = useGame('auction', initial)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<AiFailure | null>(null)
  // Hakem karar verirken oyundan çıkılırsa sonuç yazılmasın
  const alive = useRef(false)
  useEffect(() => {
    alive.current = true
    return () => void (alive.current = false)
  }, [])

  const names = players.map((p) => p.name)
  const left = (w: Wallet) => g.slots - w.items.length
  /** Boş kalan her hak için en az 1 dolar ayrılır. */
  const maxBid = (w: Wallet) => (left(w) ? w.money - left(w) + 1 : 0)

  const start = (topic: Topic) =>
    update({
      ...initial(),
      phase: 'sale',
      topic,
      queue: shuffle(topic.items),
      slots: Math.min(4, Math.floor(topic.items.length / players.length)),
      wallets: players.map(() => ({ money: 20, items: [] })),
      votes: players.map(() => 0),
      pictures: players.map(() => null),
    })

  const finish = (winners: number[], verdict: Verdict | null) => {
    addScore(winners, 3)
    update((d) => {
      d.winners = winners
      d.verdict = verdict
      d.phase = 'end'
    })
  }

  const callJudge = async () => {
    setBusy(true)
    setFailure(null)
    try {
      const lists = g.wallets.map((w) => w.items.map((x) => x.name))
      const verdict = await judgeLists(g.topic, lists, (i, url) => alive.current && update((d) => void (d.pictures[i] = url)))
      if (alive.current) finish([verdict.winner], verdict)
    } catch (e) {
      if (alive.current) setFailure(aiFailure(e))
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  const sell = () =>
    update((d) => {
      if (d.buyer == null) return
      d.undo = { queue: [...g.queue], wallets: structuredClone(g.wallets) }
      const w = d.wallets[d.buyer]
      w.items.push({ name: d.queue.shift()!, price: d.price })
      w.money -= d.price
      d.price = 1
      d.buyer = null
      if (d.wallets.every((x) => x.items.length === d.slots)) d.phase = 'lists'
    })

  const undo = () =>
    update((d) => {
      if (!d.undo) return
      Object.assign(d, d.undo, { undo: null, phase: 'sale', price: 1, buyer: null })
    })

  if (g.phase === 'setup')
    return (
      <>
        <TopBar safe title="20 Dolar Challenge" />
        <h2>Konu seçin</h2>
        <p>Herkesin 20 doları var. Ürünler tek tek çıkar, sesli pazarlık edersiniz. Göreve en uygun listeyi kuran kazanır.</p>
        <TopicPicker players={players.length} onPick={start} />
      </>
    )

  if (g.phase === 'sale') {
    const top = Math.max(...g.wallets.map(maxBid))
    return (
      <>
        <TopBar title={g.topic.title} />
        <p>{g.topic.goal}</p>
        <Panel className="lot">
          <p>Satışta</p>
          <div className="big">{g.queue[0]}</div>
        </Panel>
        <Stepper
          t="price"
          label="Fiyatı"
          value={`$${g.price}`}
          onStep={(n) =>
            update((d) => {
              d.price = clamp(d.price + n, 1, top)
              if (d.buyer != null && maxBid(g.wallets[d.buyer]) < d.price) d.buyer = null
            })
          }
        />
        <h3>Kim aldı?</h3>
        <div className="buy">
          {g.wallets.map((w, i) => (
            <Btn
              key={i}
              t="buyer"
              v={i}
              className={cx(g.buyer === i && 'on')}
              disabled={maxBid(w) < g.price}
              onClick={() => update((d) => void (d.buyer = i))}
            >
              {players[i].name}
              <small>{left(w) ? `$${w.money} kaldı, ${left(w)} hak` : 'Listesi doldu'}</small>
              <div className="bar">
                <i style={{ width: `${w.money * 5}%` }} />
              </div>
            </Btn>
          ))}
        </div>
        <Go t="sell" disabled={g.buyer == null} onClick={sell}>
          {g.buyer == null ? 'Alan kişiyi seç' : `Sat: ${players[g.buyer].name}, $${g.price}`}
        </Go>
        <div className="row">
          <Ghost
            t="skip"
            onClick={() =>
              update((d) => {
                d.queue.push(d.queue.shift()!)
                d.price = 1
                d.buyer = null
              })
            }
          >
            Kimse istemedi
          </Ghost>
          <Ghost t="undo" disabled={!g.undo} onClick={undo}>
            Geri al
          </Ghost>
        </div>
        <p>Her boş hak için en az 1 dolar ayrılır, o yüzden kimse listesini boş bırakamaz.</p>
      </>
    )
  }

  if (g.phase === 'lists')
    return (
      <>
        <TopBar title="Listeler hazır" />
        <h2>En iyi liste kimin?</h2>
        <p>{g.topic.goal}</p>
        <JudgeButtons
          busy={busy}
          failure={failure}
          onJudge={() => void callJudge()}
          onVote={() => update((d) => void (d.phase = 'vote'))}
        />
        <ListCards names={names} wallets={g.wallets} pictures={g.pictures} waiting={busy} />
        {!busy && <Ghost onClick={undo}>Son satışı geri al</Ghost>}
      </>
    )

  if (g.phase === 'vote') {
    const total = g.votes.reduce((a, b) => a + b, 0)
    return (
      <>
        <TopBar title="Oylama" />
        <h2>En iyi liste kimin?</h2>
        <p>
          Herkes bir oy versin. Beğendiğiniz listeye dokunun: {total}/{players.length} oy.
        </p>
        <div className="stack">
          {g.wallets.map((w, i) => (
            <Btn key={i} t="vote" v={i} disabled={total >= players.length} onClick={() => update((d) => void d.votes[i]++)}>
              <div className="top">
                <span>{players[i].name}</span>
                <span>{g.votes[i]} oy</span>
              </div>
              {w.items.map((x) => (
                <div className="top light" key={x.name}>
                  <span>{x.name}</span>
                  <span>${x.price}</span>
                </div>
              ))}
            </Btn>
          ))}
        </div>
        <Go
          t="finish"
          disabled={!total}
          onClick={() => {
            const best = Math.max(...g.votes)
            finish(
              g.votes.flatMap((v, i) => (v === best ? [i] : [])),
              null,
            )
          }}
        >
          Kazananı açıkla
        </Go>
        <div className="row">
          <Ghost onClick={() => update((d) => void d.votes.fill(0))}>Oyları sıfırla</Ghost>
          <Ghost onClick={() => update((d) => void (d.phase = 'lists'))}>Hakeme dön</Ghost>
        </div>
      </>
    )
  }

  return (
    <>
      <TopBar safe title="Sonuç" />
      <Panel center>
        <p>{g.verdict ? 'Hakemin kararı' : 'Gecenin en iyi pazarlıkçısı'}</p>
        <h2>{g.winners.map((i) => players[i].name).join(' ve ')}</h2>
        {g.verdict && <p>{g.verdict.reason}</p>}
        <p>+3 puan</p>
      </Panel>
      <ListCards names={names} wallets={g.wallets} pictures={g.pictures} verdict={g.verdict} />
      <RoundEnd again="Yeni konu" onAgain={() => update(initial())} />
    </>
  )
}
