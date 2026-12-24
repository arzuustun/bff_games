import { FOREHEAD } from '../data'
import { secondsLeft, useGame, useNow } from '../lib/hooks'
import { playTimeUp, unlockSound } from '../lib/sound'
import { shuffle } from '../lib/utils'
import { useApp } from '../store'
import { Btn, Choices, Go, Panel, RoundEnd, TopBar } from '../ui'

interface State {
  phase: 'setup' | 'ready' | 'play' | 'turn' | 'end'
  choice: string
  turn: number
  word: string
  end: number
  right: string[]
  passed: string[]
}

const MIXED = 'Karışık'
const SECONDS = 60
/** Telefonu alna götürmek için süre */
const WARMUP = 3
const initial = (): State => ({
  phase: 'setup',
  choice: MIXED,
  turn: 0,
  word: '',
  end: 0,
  right: [],
  passed: [],
})

function Play({ end, word, onTimeUp, onAnswer }: { end: number; word: string; onTimeUp(): void; onAnswer(ok: boolean): void }) {
  const now = useNow(200, () => {
    if (Date.now() < end) return
    playTimeUp()
    onTimeUp()
  })
  const left = secondsLeft(end, now)
  const waiting = left > SECONDS
  return (
    <>
      <Panel className="forehead">
        <div className="big">{waiting ? left - SECONDS : word}</div>
        <p>{waiting ? 'Telefonu alnına koy' : `${left} saniye`}</p>
      </Panel>
      <div className="pair">
        <Btn t="answer" v="no" disabled={waiting} onClick={() => onAnswer(false)}>
          Pas
        </Btn>
        <Btn t="answer" v="yes" className="good" disabled={waiting} onClick={() => onAnswer(true)}>
          Bildi
        </Btn>
      </div>
    </>
  )
}

export default function Forehead() {
  const { players, pick, addScore } = useApp()
  const [g, update] = useGame('forehead', initial)
  const player = players[g.turn]?.name
  const draw = (choice: string) => pick(FOREHEAD[choice === MIXED ? shuffle(Object.keys(FOREHEAD))[0] : choice])

  const start = () => {
    unlockSound()
    update({
      ...g,
      phase: 'play',
      word: draw(g.choice),
      end: Date.now() + (SECONDS + WARMUP) * 1000,
      right: [],
      passed: [],
    })
  }
  const answer = (ok: boolean) => {
    const word = draw(g.choice)
    update((d) => {
      ;(ok ? d.right : d.passed).push(d.word)
      d.word = word
    })
  }
  const finish = () => {
    addScore([g.turn], g.right.length)
    update((d) => void (d.phase = 'turn'))
  }

  switch (g.phase) {
    case 'setup':
      return (
        <>
          <TopBar safe title="Alnımda Ne Var?" />
          <Panel>
            <p>Sırası gelen telefonu ekranı arkadaşlarına bakacak şekilde alnına tutar. Diğerleri kelimeyi söylemeden anlatır.</p>
            <p>
              Bilince “Bildi”, takılınca “Pas”. Düğmelere yanındaki de basabilir. Her turda {SECONDS} saniye, her doğru 1 puan.
            </p>
          </Panel>
          <h2>Kategori seçin</h2>
          <Choices
            t="category"
            options={[MIXED, ...Object.keys(FOREHEAD)].map((c) => ({
              value: c,
              label: c,
            }))}
            onPick={(choice) => update({ ...initial(), phase: 'ready', choice })}
          />
        </>
      )
    case 'ready':
      return (
        <>
          <TopBar title={`${g.turn + 1}/${players.length} kişi`} />
          <Panel center>
            <p>Sıradaki</p>
            <h2>{player}</h2>
            <p>Başla'ya bas ve {WARMUP} saniye içinde telefonu alnına koy. Ekrana bakma.</p>
          </Panel>
          <Go t="start" onClick={start}>
            Başla
          </Go>
        </>
      )
    case 'play':
      return (
        <>
          <TopBar title={player} />
          <Play end={g.end} word={g.word} onTimeUp={finish} onAnswer={answer} />
        </>
      )
    case 'turn': {
      const last = g.turn + 1 >= players.length
      return (
        <>
          <TopBar title="Süre doldu" />
          <Panel center>
            <p>{player}</p>
            <h2>{g.right.length} doğru</h2>
            {g.right.length > 0 && <p>{g.right.join(', ')}</p>}
            {g.passed.length > 0 && <p>Pas: {g.passed.join(', ')}</p>}
          </Panel>
          <Go
            t="next"
            onClick={() =>
              update((d) => {
                if (last) d.phase = 'end'
                else {
                  d.turn++
                  d.phase = 'ready'
                }
              })
            }
          >
            {last ? 'Puanları göster' : `Sıradaki: ${players[g.turn + 1].name}`}
          </Go>
        </>
      )
    }
    case 'end':
      return (
        <>
          <TopBar safe title="Tur bitti" />
          <RoundEnd again="Yeniden oyna" onAgain={() => update(initial())} />
        </>
      )
  }
}
