import { type FormEvent, type ReactNode, useState } from 'react'
import { AI_MESSAGES, type AiFailure, type Verdict, aiFailure, createTopic, enoughItems, parseItems, setPartyCode } from '../lib/ai'
import { cx } from '../lib/utils'
import { MIN_ITEMS_PER_PLAYER, TOPICS, TOPIC_PACKS, type Topic } from '../topics'
import { Btn, Choices, Go, Panel } from '../ui'

export interface Wallet {
  money: number
  items: { name: string; price: number }[]
}

export function PartyCode({ onSaved }: { onSaved(): void }) {
  const [code, setCode] = useState('')
  const save = (e: FormEvent) => {
    e.preventDefault()
    setPartyCode(code)
    onSaved()
  }
  return (
    <form className="panel" onSubmit={save}>
      <label htmlFor="party-code">Parti şifresi</label>
      <div className="addr">
        <input id="party-code" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
        <Btn t="code" type="submit" disabled={!code.trim()}>
          Devam
        </Btn>
      </div>
      <p>Siteyi kuran kişi belirledi. Bu telefonda bir kez girmen yeterli.</p>
    </form>
  )
}

/** Hazır konular, AI ile konu ve elle yazılan liste */
export function TopicPicker({ players, selected, onPick }: { players: number; selected?: string; onPick(topic: Topic): void }) {
  const [pack, setPack] = useState(TOPIC_PACKS[0].name)
  const [idea, setIdea] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<AiFailure | null>(null)
  const [custom, setCustom] = useState('')
  const [error, setError] = useState('')

  const generate = async () => {
    setBusy(true)
    setFailure(null)
    try {
      onPick(await createTopic(idea.trim()))
    } catch (e) {
      setFailure(aiFailure(e))
    } finally {
      setBusy(false)
    }
  }

  const saveCustom = () => {
    const items = parseItems(custom)
    if (!enoughItems(items, players))
      return setError(`Şu an ${items.length} ürün var, en az ${players * MIN_ITEMS_PER_PLAYER} farklı ürün gerekiyor.`)
    setError('')
    onPick({ title: 'Kendi listemiz', goal: 'En iyi listeyi kur.', items })
  }

  return (
    <>
      <div className="scroll">
        {TOPIC_PACKS.map((p) => (
          <Btn
            key={p.name}
            t="pack"
            v={p.name}
            className={cx(p.name === pack && 'on')}
            aria-pressed={p.name === pack}
            onClick={() => setPack(p.name)}
          >
            {p.name}
          </Btn>
        ))}
      </div>
      <Choices
        t="topic"
        layout="stack"
        value={selected}
        options={TOPIC_PACKS.find((p) => p.name === pack)!.topics.map((x) => ({
          value: x.title,
          label: (
            <span className="topic">
              {x.title}
              <small>{x.goal}</small>
            </span>
          ),
        }))}
        onPick={(title) => onPick(TOPICS.find((x) => x.title === title)!)}
      />
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault()
          if (idea.trim().length > 1 && !busy) void generate()
        }}
      >
        <h3>AI ile konu üret</h3>
        <label htmlFor="idea">Fikrini yaz, ürünleri AI bulsun.</label>
        <div className="addr">
          <input
            id="idea"
            maxLength={80}
            autoComplete="off"
            placeholder="Örneğin: en iyi okul gezisi"
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
          />
          <Btn t="idea" type="submit" disabled={busy || idea.trim().length < 2}>
            {busy ? 'Üretiliyor...' : 'Üret'}
          </Btn>
        </div>
        {failure && (
          <p className="msg" role="status">
            {failure === 'code' || failure === 'failed'
              ? AI_MESSAGES[failure].split('. ')[0]
              : 'AI şu an kullanılamıyor, hazır konulardan seçin'}
          </p>
        )}
      </form>
      {failure === 'code' && <PartyCode onSaved={() => void generate()} />}
      <details>
        <summary>Kendi ürün listeni yaz</summary>
        <div className="stack">
          <textarea
            rows={4}
            aria-label="Kendi ürün listeniz"
            placeholder="Virgülle ayırın: Ali'nin arabası, bedava pizza, ..."
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
          />
          <p role="status">{error || `En az ${players * MIN_ITEMS_PER_PLAYER} ürün yazın.`}</p>
          <Go t="custom" onClick={saveCustom}>
            Bu listeyi kullan
          </Go>
        </div>
      </details>
    </>
  )
}

/** Oyuncuların listeleri: varsa görsel ve hakemin yorumu */
export function ListCards(props: {
  names: string[]
  wallets: Wallet[]
  pictures: (string | null)[]
  waiting?: boolean
  verdict?: Verdict | null
}) {
  const order = [...props.wallets.keys()]
  if (props.verdict) order.sort((a, b) => Number(b === props.verdict!.winner) - Number(a === props.verdict!.winner))
  return (
    <div className="lists">
      {order.map((i) => (
        <Panel key={i} className={cx('list', props.verdict?.winner === i && 'winner')}>
          {props.pictures[i] ? (
            <img src={props.pictures[i]} alt={`${props.names[i]} listesinin hayali resmi`} />
          ) : (
            props.waiting && <div className="drawing">Çiziliyor...</div>
          )}
          <h3>{props.names[i]}</h3>
          {props.verdict?.comments[i] && <p>{props.verdict.comments[i]}</p>}
          <ul>
            {props.wallets[i].items.map((x) => (
              <li key={x.name}>
                <span>{x.name}</span>
                <span>${x.price}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ))}
    </div>
  )
}

/** Hakem çağırma düğmeleri */
export function JudgeButtons({
  busy,
  failure,
  onJudge,
  onVote,
}: {
  busy: boolean
  failure: AiFailure | null
  onJudge(): void
  onVote(): void
}) {
  let note: ReactNode = 'AI hakem her listeyi hayali bir resme çevirir ve kazananı seçer.'
  if (busy) note = 'Hakem düşünüyor, resimler çiziliyor. Bu yarım dakika sürebilir.'
  else if (failure) note = AI_MESSAGES[failure]
  return (
    <>
      <p role="status" className={cx(!busy && failure && 'bar2')}>
        {note}
      </p>
      {!busy && failure === 'code' && <PartyCode onSaved={onJudge} />}
      <Go t="judge" disabled={busy} onClick={onJudge}>
        {busy ? 'Hakem karar veriyor...' : failure ? 'Hakemi yeniden çağır' : 'AI hakemi çağır'}
      </Go>
      <Btn t="table" className="ghost" disabled={busy} onClick={onVote}>
        Masa oylasın
      </Btn>
    </>
  )
}
