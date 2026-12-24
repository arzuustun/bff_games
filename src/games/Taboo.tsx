import { TABOO_CARDS } from '../data'
import { secondsLeft, useGame, useNow } from '../lib/hooks'
import { playTimeUp, unlockSound } from '../lib/sound'
import { formatTime, shuffle } from '../lib/utils'
import { useApp } from '../store'
import { Btn, Ghost, Go, Panel, RoundEnd, TopBar } from '../ui'

const TEAMS = [
  { name: 'Kırmızı', color: '#c4122f' },
  { name: 'Mavi', color: '#1f3dd6' },
]
const WORDS = TABOO_CARDS.map(([word]) => word)
const TURN_SECONDS = 60

interface State {
  phase: 'setup' | 'ready' | 'play' | 'summary' | 'end'
  /** Her oyuncunun takımı: 0 ya da 1 */
  teams: number[]
  round: number
  scores: [number, number]
  points: number
  passes: number
  card: string
  end: number
}

const mixTeams = (n: number) => {
  const teams: number[] = []
  shuffle([...Array(n).keys()]).forEach((player, k) => (teams[player] = k % 2))
  return teams
}
const initial = (players: number): State => ({
  phase: 'setup',
  teams: mixTeams(players),
  round: 0,
  scores: [0, 0],
  points: 0,
  passes: 3,
  card: '',
  end: 0,
})

function Timer({ end, onDone }: { end: number; onDone(): void }) {
  const now = useNow(500, () => {
    if (Date.now() < end) return
    playTimeUp()
    onDone()
  })
  return (
    <div className="big" style={{ fontSize: 44, textAlign: 'center' }}>
      {formatTime(secondsLeft(end, now))}
    </div>
  )
}

export default function Taboo() {
  const { players, pick, addScore } = useApp()
  const [g, update] = useGame('taboo', () => initial(players.length))
  const members = (t: number) => [...players.keys()].filter((i) => g.teams[i] === t)
  const team = g.round % 2
  // Herkes en az bir kez anlatsın
  const rounds = 2 * Math.max(members(0).length, members(1).length)

  const nextCard = (points: number, passes = 0) => {
    const card = pick(WORDS)
    update((d) => {
      d.points += points
      d.passes -= passes
      d.card = card
    })
  }

  switch (g.phase) {
    case 'setup': {
      const ok = members(0).length > 1 && members(1).length > 1
      return (
        <>
          <TopBar safe title="Yasak Kelime" />
          <h2>Takımlar</h2>
          <p>Takımını değiştirmek için isme dokunun.</p>
          <div className="row" style={{ alignItems: 'start' }}>
            {TEAMS.map((x, t) => (
              <div className="stack" key={x.name}>
                <h3>{x.name} takım</h3>
                {members(t).map((i) => (
                  <Btn
                    key={i}
                    t="swap"
                    v={i}
                    style={{ background: x.color, color: '#fff' }}
                    onClick={() => update((d) => void (d.teams[i] = 1 - t))}
                  >
                    {players[i].name}
                  </Btn>
                ))}
              </div>
            ))}
          </div>
          <Ghost onClick={() => update((d) => void (d.teams = mixTeams(players.length)))}>Karıştır</Ghost>
          <p>
            Her tur {TURN_SECONDS} saniye. Doğru +1, yasaklı kelime −1, tur başına 3 pas. Herkes en az bir kez anlatır. Kazanan takımın her
            üyesi 2 puan alır.
          </p>
          <Go t="start" disabled={!ok} onClick={() => update((d) => void (d.phase = 'ready'))}>
            {ok ? 'Başla' : 'Her takımda en az 2 kişi olmalı'}
          </Go>
        </>
      )
    }
    case 'ready': {
      const own = members(team)
      return (
        <>
          <TopBar title={`Tur ${g.round + 1}/${rounds}`} />
          <Panel center>
            <p style={{ color: TEAMS[team].color, fontWeight: 700 }}>{TEAMS[team].name} takım</p>
            <p>Anlatan</p>
            <h2>{players[own[Math.floor(g.round / 2) % own.length]].name}</h2>
            <p>
              {TEAMS[1 - team].name} takımdan biri yanına geçip yasaklıları kontrol etsin. {TEAMS[team].name} takım ekrana bakmasın.
            </p>
            <Go
              t="go"
              onClick={() => {
                unlockSound()
                const card = pick(WORDS)
                update((d) => void Object.assign(d, { phase: 'play', points: 0, passes: 3, card, end: Date.now() + TURN_SECONDS * 1000 }))
              }}
            >
              Süreyi başlat
            </Go>
          </Panel>
        </>
      )
    }
    case 'play':
      return (
        <>
          <TopBar title={`${TEAMS[team].name}: ${g.points} puan`} />
          <Timer end={g.end} onDone={() => update((d) => void (d.phase = 'summary'))} />
          <Panel center>
            <h2>{g.card}</h2>
            <ul className="ban">
              {TABOO_CARDS.find(([w]) => w === g.card)?.[1].map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Panel>
          <Btn t="right" className="good" style={{ minHeight: 64, fontSize: 20 }} onClick={() => nextCard(1)}>
            Doğru
          </Btn>
          <div className="row">
            <Btn t="banned" className="badb" onClick={() => nextCard(-1)}>
              Yasaklıyı söyledi
            </Btn>
            <Btn t="skip" disabled={!g.passes} onClick={() => nextCard(0, 1)}>
              Pas ({g.passes})
            </Btn>
          </div>
        </>
      )
    case 'summary': {
      const total = g.scores.map((s, t) => (t === team ? s + g.points : s)) as [number, number]
      const last = g.round + 1 >= rounds
      return (
        <>
          <TopBar title="Süre doldu" />
          <Panel center>
            <p>{TEAMS[team].name} takım bu turda</p>
            <h2>{g.points} puan</h2>
            <div className="row">
              {[-1, 1].map((n) => (
                <Btn key={n} t="fix" v={n} onClick={() => update((d) => void (d.points += n))}>
                  {n < 0 ? '−1' : '+1'}
                </Btn>
              ))}
            </div>
            <p>Yanlış basıldıysa buradan düzeltin.</p>
          </Panel>
          <Panel>
            {TEAMS.map((x, t) => (
              <div className="top" key={x.name}>
                <span>{x.name} takım</span>
                <b>{total[t]}</b>
              </div>
            ))}
          </Panel>
          <Go
            t="next"
            onClick={() => {
              if (last) {
                if (total[0] === total[1]) addScore([...players.keys()], 1)
                else addScore(members(total[0] > total[1] ? 0 : 1), 2)
              }
              update((d) => {
                d.scores = total
                if (last) d.phase = 'end'
                else {
                  d.round++
                  d.phase = 'ready'
                }
              })
            }}
          >
            {last ? 'Sonucu göster' : 'Sıradaki tur'}
          </Go>
        </>
      )
    }
    case 'end': {
      const [a, b] = g.scores
      return (
        <>
          <TopBar safe title="Sonuç" />
          <Panel center>
            <h2>{a === b ? 'Berabere' : `${TEAMS[a > b ? 0 : 1].name} takım kazandı`}</h2>
            <p>
              {a} – {b}
            </p>
            <p>{a === b ? 'Herkese +1 puan' : 'Kazanan takımın her üyesine +2 puan'}</p>
          </Panel>
          <RoundEnd again="Yeniden oyna" onAgain={() => update({ ...initial(players.length), teams: g.teams })} />
        </>
      )
    }
  }
}
