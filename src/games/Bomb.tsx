import bombIcon from '../assets/bomb.svg'
import { BOMB_TOPICS } from '../data'
import { useGame, useNow } from '../lib/hooks'
import { playBoom, playTick, unlockSound } from '../lib/sound'
import { random } from '../lib/utils'
import { useApp } from '../store'
import { Choices, Ghost, Go, Panel, RoundEnd, TopBar } from '../ui'

interface State {
  phase: 'setup' | 'ticking' | 'boom' | 'end'
  topic: string
  holder: number
  end: number
}

const initial = (): State => ({ phase: 'setup', topic: '', holder: 0, end: 0 })
const BombImage = () => <img className="bomb" src={bombIcon} alt="" />

function Fuse({ end, onBoom }: { end: number; onBoom(): void }) {
  useNow(500, () => {
    if (Date.now() < end) return playTick()
    playBoom()
    onBoom()
  })
  return <BombImage />
}

export default function Bomb() {
  const { players, pick, addScore } = useApp()
  const [g, update] = useGame('bomb', initial)
  const holder = players[g.holder].name

  const start = () => {
    unlockSound()
    update({ phase: 'ticking', topic: pick(BOMB_TOPICS), holder: random(players.length), end: Date.now() + 25_000 + random(45_000) })
  }

  switch (g.phase) {
    case 'setup':
      return (
        <>
          <TopBar safe title="Bomba" />
          <Panel center>
            <BombImage />
            <h2>Fitil yanınca kaçış yok</h2>
            <p>
              Bir konu çıkar. Sırası gelen konuya uyan bir şey söyler, düğmeye basıp telefonu yanındakine verir. Aynı cevap iki kez
              sayılmaz.
            </p>
            <p>Bomba 25–70 saniye arasında rastgele patlar. Elinde patlayan hariç herkes 1 puan alır.</p>
          </Panel>
          <p>Sıra, ana sayfadaki isim listesine göre ilerler. O sırayla oturun.</p>
          <Go t="start" onClick={start}>
            Fitili yak
          </Go>
        </>
      )
    case 'ticking':
      return (
        <>
          <TopBar title="Bomba" />
          <Panel center>
            <p>Konu</p>
            <h2>{g.topic}</h2>
          </Panel>
          <Fuse end={g.end} onBoom={() => update((d) => void (d.phase = 'boom'))} />
          <h2 style={{ textAlign: 'center' }}>{holder}</h2>
          <Go t="pass" onClick={() => update((d) => void (d.holder = (d.holder + 1) % players.length))}>
            Söyledim, devret
          </Go>
          <Ghost
            t="topic"
            onClick={() => {
              const topic = pick(BOMB_TOPICS)
              update((d) => void (d.topic = topic))
            }}
          >
            Konuyu değiştir
          </Ghost>
        </>
      )
    case 'boom':
      return (
        <>
          <TopBar title="Patladı" />
          <h2>Bomba kimin elindeydi?</h2>
          <Choices
            t="holder"
            value={g.holder}
            options={players.map((p, i) => ({ value: i, label: p.name }))}
            onPick={(i) => update((d) => void (d.holder = i))}
          />
          <Go
            t="confirm"
            onClick={() => {
              addScore(
                [...players.keys()].filter((i) => i !== g.holder),
                1,
              )
              update((d) => void (d.phase = 'end'))
            }}
          >
            Evet, {holder} yandı
          </Go>
        </>
      )
    case 'end':
      return (
        <>
          <TopBar safe title="Patladı" />
          <h2>{holder} yandı</h2>
          <p>Diğer herkese +1 puan.</p>
          <RoundEnd again="Yeni bomba" onAgain={start} />
        </>
      )
  }
}
