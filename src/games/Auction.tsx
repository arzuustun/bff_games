import { useState } from 'react'
import { THEMES } from '../data'
import { useGame } from '../lib/hooks'
import { clamp, cx, shuffle } from '../lib/utils'
import { useApp } from '../store'
import { Btn, Choices, Ghost, Go, Panel, RoundEnd, Stepper, TopBar } from '../ui'

interface Wallet {
  money: number
  items: { name: string; price: number }[]
}

interface State {
  phase: 'setup' | 'sale' | 'vote' | 'end'
  topic: string
  queue: string[]
  slots: number
  wallets: Wallet[]
  price: number
  buyer: number | null
  votes: number[]
  winners: number[]
  /** Son satıştan önceki hali, geri almak için */
  undo: Pick<State, 'queue' | 'wallets'> | null
}

const initial = (): State => ({
  phase: 'setup',
  topic: '',
  queue: [],
  slots: 4,
  wallets: [],
  price: 1,
  buyer: null,
  votes: [],
  winners: [],
  undo: null,
})

export default function Auction() {
  const { players, addScore } = useApp()
  const [g, update] = useGame('auction', initial)
  const [custom, setCustom] = useState('')
  const [error, setError] = useState('')
  const need = players.length * 2

  const left = (w: Wallet) => g.slots - w.items.length
  /** Boş kalan her hak için en az 1 dolar ayrılır. */
  const maxBid = (w: Wallet) => (left(w) ? w.money - left(w) + 1 : 0)

  const start = (topic: string, items: string[]) =>
    update({
      ...initial(),
      phase: 'sale',
      topic,
      queue: shuffle(items),
      slots: Math.min(4, Math.floor(items.length / players.length)),
      wallets: players.map(() => ({ money: 20, items: [] })),
      votes: players.map(() => 0),
    })

  const startCustom = () => {
    const items = [
      ...new Set(
        custom
          .split(/[,\n]/)
          .map((x) => x.trim())
          .filter(Boolean),
      ),
    ]
    if (items.length < need) setError(`Şu an ${items.length} ürün var, en az ${need} farklı ürün gerekiyor.`)
    else start('Kendi listemiz', items)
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
      if (d.wallets.every((x) => x.items.length === d.slots)) d.phase = 'vote'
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
        <p>Ürünler tek tek çıkar, sesli pazarlık edersiniz. Parası yeten alır, sonunda en iyi listeyi masa oylar.</p>
        <Choices
          t="topic"
          layout="stack"
          options={Object.keys(THEMES).map((x) => ({ value: x, label: x }))}
          onPick={(x) => start(x, THEMES[x])}
        />
        <h3>Ya da kendi listeniz</h3>
        <textarea
          rows={4}
          aria-label="Kendi ürün listeniz"
          placeholder="Virgülle ayırın: Ali'nin arabası, bedava pizza, ..."
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
        />
        <p role="status">{error || `En az ${need} ürün yazın.`}</p>
        <Go t="custom" onClick={startCustom}>
          Kendi listemizle oyna
        </Go>
      </>
    )

  if (g.phase === 'sale') {
    const top = Math.max(...g.wallets.map(maxBid))
    return (
      <>
        <TopBar title={g.topic} />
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
            const winners = g.votes.flatMap((v, i) => (v === best ? [i] : []))
            addScore(winners, 3)
            update((d) => {
              d.winners = winners
              d.phase = 'end'
            })
          }}
        >
          Kazananı açıkla
        </Go>
        <div className="row">
          <Ghost onClick={() => update((d) => void d.votes.fill(0))}>Oyları sıfırla</Ghost>
          <Ghost onClick={undo}>Son satışı geri al</Ghost>
        </div>
      </>
    )
  }

  return (
    <>
      <TopBar safe title="Sonuç" />
      <Panel center>
        <p>Gecenin en iyi pazarlıkçısı</p>
        <h2>{g.winners.map((i) => players[i].name).join(' ve ')}</h2>
        <p>+3 puan</p>
      </Panel>
      <RoundEnd again="Yeni konu" onAgain={() => update(initial())} />
    </>
  )
}
