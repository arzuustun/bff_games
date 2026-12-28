import { useState } from 'react'
import { CATS, SIMILAR } from '../data'
import { secondsLeft, useGame, useNow } from '../lib/hooks'
import { formatTime, random, shuffle } from '../lib/utils'
import { useApp } from '../store'
import { Btn, Choices, Go, Panel, PassPhone, RoundEnd, TopBar } from '../ui'

interface State {
  phase: 'setup' | 'cards' | 'talk' | 'verdict' | 'end'
  /** Seçilen kategori; "Karışık" olabilir */
  choice: string
  category: string
  word: string
  imposters: number[]
  first: number
  at: number
  shown: boolean
  end: number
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
  const [count, setCount] = useState(1)
  const names = (ids: number[]) => ids.map((i) => players[i].name).join(' ve ')

  const start = (choice: string) => {
    const category = choice === MIXED ? shuffle(Object.keys(CATS))[0] : choice
    const ids = shuffle([...players.keys()])
    const word = pick(CATS[category])
    update({
      ...initial(),
      phase: 'cards',
      choice,
      category,
      word,
      imposters: ids.slice(0, players.length > 5 ? count : 1),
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
          <h2>Kategori seçin</h2>
          <p>
            Telefon elden ele dolaşır, herkes gizli kelimeyi görür. Imposter'a aynı kategoriden benzer başka bir kelime çıkar.
          </p>
          {players.length > 5 && (
            <Choices
              t="count"
              layout="row"
              value={count}
              options={[1, 2].map((n) => ({ value: n, label: `${n} imposter` }))}
              onPick={setCount}
            />
          )}
          <Choices t="category" options={[MIXED, ...Object.keys(CATS)].map((c) => ({ value: c, label: c }))} onPick={start} />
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
              {isImposter && (
                <p>
                  Senin kelimen: <b>{SIMILAR[g.word]}</b>
                </p>
              )}
              <p>
                {isImposter
                  ? 'Asıl kelime seninkine benziyor. Çaktırma, diğerlerini dinleyip bulmaya çalış.'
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
                      d.end = Date.now() + 180_000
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
            <Countdown end={g.end} />
          </Panel>
          <h3>Masa kimi suçluyor?</h3>
          <Choices
            t="accuse"
            value={g.accused}
            options={players.map((p, i) => ({ value: i, label: p.name }))}
            onPick={(i) => update((d) => void (d.accused = i))}
          />
          <Go t="judge" disabled={g.accused == null} onClick={() => update((d) => void (d.phase = 'verdict'))}>
            {g.accused == null ? 'Bir kişi seçin' : `Kararımız: ${players[g.accused].name}`}
          </Go>
        </>
      )
    case 'verdict': {
      const caught = g.imposters.includes(g.accused!)
      return (
        <>
          <TopBar title="Karar" />
          <Panel center>
            <p>{players[g.accused!].name}</p>
            <h2>{caught ? 'Imposter yakalandı' : 'Imposter değildi'}</h2>
            <p>
              {caught ? (
                'Son şansı var: kelimeyi sesli tahmin etsin. Doğruysa imposter kazanır.'
              ) : (
                <>
                  Imposter: <b>{names(g.imposters)}</b>. Kelime: <b>{g.word}</b>.
                </>
              )}
            </p>
          </Panel>
          {caught ? (
            <div className="row">
              <Btn t="guess" v="yes" onClick={() => finish(true)}>
                Kelimeyi bildi
              </Btn>
              <Btn t="guess" v="no" onClick={() => finish(false)}>
                Bilemedi
              </Btn>
            </div>
          ) : (
            <Go t="guess" v="yes" onClick={() => finish(true)}>
              Puanları yaz
            </Go>
          )}
        </>
      )
    }
    case 'end':
      return (
        <>
          <TopBar title="Sonuç" />
          <Panel center>
            <h2>{g.escaped ? 'Imposter kazandı' : 'Masa kazandı'}</h2>
            <p>{g.escaped ? `${names(g.imposters)} +2 puan` : 'Imposter dışında herkese +1 puan'}</p>
            <p>
              Imposter: <b>{names(g.imposters)}</b>. Kelime: <b>{g.word}</b>
            </p>
          </Panel>
          <RoundEnd again="Yeni tur" onAgain={() => start(g.choice)} />
        </>
      )
  }
}
