import { CATS, SIMILAR } from '../data'
import { TALK_TIMES, imposterCounts, maxImposters } from '../lib/imposter'
import { secondsLeft, useGame, useNow } from '../lib/hooks'
import { formatTime, random, shuffle } from '../lib/utils'
import { useApp } from '../store'
import { Choices, Go, Panel, PassPhone, RoundEnd, TopBar } from '../ui'

interface State {
  phase: 'setup' | 'cards' | 'talk' | 'end'
  /** Seçilen kategori; "Karışık" olabilir */
  choice: string
  category: string
  word: string
  imposters: number[]
  first: number
  at: number
  shown: boolean
  /** 0 ise süre sınırı yok */
  end: number
  count: number
  minutes: number
  hint: boolean
  accused: number | null
  escaped: boolean
}

const MIXED = 'Karışık'
const initial = (): State => ({
  phase: 'setup',
  choice: MIXED,
  category: '',
  word: '',
  imposters: [],
  first: 0,
  at: 0,
  shown: false,
  end: 0,
  count: 1,
  minutes: 3,
  hint: true,
  accused: null,
  escaped: false,
})

function Countdown({ end }: { end: number }) {
  const s = secondsLeft(end, useNow())
  return (
    <div className="big" style={{ fontSize: 48 }}>
      {s ? formatTime(s) : 'Süre doldu'}
    </div>
  )
}

export default function Imposter() {
  const { players, pick, addScore } = useApp()
  const [g, update] = useGame('imposter', initial)
  // Eski kayıtlarda ayarlar olmayabilir.
  const { minutes = 3, hint = true } = g
  const count = Math.min(g.count ?? 1, maxImposters(players.length))
  const names = (ids: number[]) => ids.map((i) => players[i].name).join(' ve ')

  const start = () => {
    const choice = g.choice
    const category = choice === MIXED ? shuffle(Object.keys(CATS))[0] : choice
    const ids = shuffle([...players.keys()])
    const word = pick(CATS[category])
    update({
      ...initial(),
      count,
      minutes,
      hint,
      phase: 'cards',
      choice,
      category,
      word,
      imposters: ids.slice(0, count),
      first: random(players.length),
    })
  }

  const finish = (escaped: boolean) => {
    if (escaped) addScore(g.imposters, 2)
    else
      addScore(
        [...players.keys()].filter((i) => !g.imposters.includes(i)),
        1,
      )
    update((d) => {
      d.escaped = escaped
      d.phase = 'end'
    })
  }

  switch (g.phase) {
    case 'setup':
      return (
        <>
          <TopBar title="Imposter Kim?" />
          <p>Telefon elden ele dolaşır, herkes gizli kelimeyi görür. Imposter göremez.</p>
          <h3>Kaç imposter?</h3>
          <Choices
            t="count"
            layout="row"
            value={count}
            options={imposterCounts(players.length)}
            onPick={(n) => update((d) => void (d.count = n))}
          />
          <h3>Konuşma süresi</h3>
          <Choices t="minutes" value={minutes} options={TALK_TIMES} onPick={(n) => update((d) => void (d.minutes = n))} />
          <h3>Imposter'a ipucu verilsin mi?</h3>
          <Choices
            t="hint"
            layout="row"
            value={hint ? 1 : 0}
            options={[
              { value: 1, label: 'Evet' },
              { value: 0, label: 'Hayır' },
            ]}
            onPick={(x) => update((d) => void (d.hint = x === 1))}
          />
          <p>{hint ? 'Imposter benzer bir kelime görür.' : 'Imposter yalnızca kategoriyi görür.'}</p>
          <h3>Kategori</h3>
          <Choices
            t="category"
            value={g.choice}
            options={[MIXED, ...Object.keys(CATS)].map((c) => ({ value: c, label: c }))}
            onPick={(c) => update((d) => void (d.choice = c))}
          />
          <Go t="start" onClick={start}>
            Kartları dağıt
          </Go>
        </>
      )
    case 'cards': {
      const isImposter = g.imposters.includes(g.at)
      return (
        <>
          <TopBar title={`${g.at + 1}/${players.length} kişi`} />
          {!g.shown ? (
            <PassPhone
              to={players[g.at].name}
              note="Ekrana senden başkası bakmasın."
              onReady={() => update((d) => void (d.shown = true))}
            />
          ) : (
            <Panel center>
              <p>
                {players[g.at].name}, kategori: {g.category}
              </p>
              <h2>{isImposter ? 'Imposter sensin' : g.word}</h2>
              {isImposter && hint && (
                <p>
                  Senin kelimen: <b>{SIMILAR[g.word]}</b>
                </p>
              )}
              <p>
                {isImposter
                  ? hint
                    ? 'Asıl kelime seninkine benziyor. Çaktırma, diğerlerini dinleyip bulmaya çalış.'
                    : 'Çaktırma, diğerlerini dinleyip kelimeyi bulmaya çalış.'
                  : 'Kelimeyi biliyormuş gibi ipucu ver ama fazla belli etme.'}
              </p>
              <Go
                t="next"
                onClick={() =>
                  update((d) => {
                    d.shown = false
                    d.at++
                    if (d.at >= players.length) {
                      d.phase = 'talk'
                      d.end = minutes ? Date.now() + minutes * 60_000 : 0
                    }
                  })
                }
              >
                Gizle ve devret
              </Go>
            </Panel>
          )}
        </>
      )
    }
    case 'talk':
      return (
        <>
          <TopBar title="Konuşma zamanı" />
          <Panel center>
            <p>İlk ipucu</p>
            <h2>{players[g.first].name}</h2>
            <p>Sırayla kelimeyle ilgili tek bir söz söyleyin. İki tur dönün, sonra tartışın.</p>
            {g.end > 0 && <Countdown end={g.end} />}
          </Panel>
          <h3>Masa kimi suçluyor?</h3>
          <Choices
            t="accuse"
            value={g.accused}
            options={players.map((p, i) => ({ value: i, label: p.name }))}
            onPick={(i) => update((d) => void (d.accused = i))}
          />
          <Go t="judge" disabled={g.accused == null} onClick={() => finish(!g.imposters.includes(g.accused!))}>
            {g.accused == null ? 'Bir kişi seçin' : `Kararımız: ${players[g.accused].name}`}
          </Go>
        </>
      )
    case 'end':
      return (
        <>
          <TopBar title="Sonuç" />
          <Panel center>
            <h2>{g.escaped ? 'Imposter kazandı' : 'Masa kazandı'}</h2>
            {g.accused != null && <p>Masanın kararı: {players[g.accused].name}</p>}
            <p>{g.escaped ? `${names(g.imposters)} +2 puan` : 'Imposter dışında herkese +1 puan'}</p>
            <p>
              Imposter: <b>{names(g.imposters)}</b>. Kelime: <b>{g.word}</b>
            </p>
          </Panel>
          <RoundEnd again="Yeni tur" onAgain={start} />
        </>
      )
  }
}
