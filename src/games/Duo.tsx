import { useEffect, useRef, useState } from 'react'
import snowman from '../assets/snowman.svg'
import tree from '../assets/tree.svg'
import { useGame } from '../lib/hooks'
import { type Cell, type Puzzle, findErrors, makePuzzle } from '../lib/puzzle'
import { cx, formatTime, shuffle } from '../lib/utils'
import { useApp } from '../store'
import { Btn, Choices, Ghost, Go, Panel, PassPhone, TopBar, goHome } from '../ui'

interface State {
  phase: 'setup' | 'handover' | 'solve' | 'end'
  puzzle: Puzzle
  cells: Cell[]
  history: { i: number; was: Cell }[]
  who: number
  /** Bulmaca ekranda açıkken geçen saniye; kapalıyken sayılmaz */
  elapsed: number
  results: { who: number; seconds: number }[]
}

const SYMBOLS = [snowman, tree]
/** Kırmızı uyarı, son dokunuştan bu kadar sonra yanar */
const ERROR_DELAY = 1000
const LABELS = ['kardan adam', 'yılbaşı ağacı']
const EMPTY: Puzzle = { solution: [], givens: [], signs: [] }
const initial = (): State => ({ phase: 'setup', puzzle: EMPTY, cells: [], history: [], who: 0, elapsed: 0, results: [] })
/** Karenin tablodaki orta noktası, yüzde olarak */
const center = (a: number, b: number) => ({
  left: `${(((a % 6) + (b % 6)) / 2 + 0.5) * (100 / 6)}%`,
  top: `${((Math.floor(a / 6) + Math.floor(b / 6)) / 2 + 0.5) * (100 / 6)}%`,
})

function Clock({ seconds, onTick }: { seconds: number; onTick(): void }) {
  const tick = useRef(onTick)
  tick.current = onTick
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === 'visible' && tick.current(), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="big" style={{ fontSize: 32, textAlign: 'center' }}>
      {formatTime(seconds)}
    </div>
  )
}

export default function Duo() {
  const players = useApp((s) => s.players)
  const [g, update] = useGame('duo', initial)
  const [who, setWho] = useState(0)
  const [level, setLevel] = useState(0)
  const { puzzle } = g
  // Tek kişilik: oyuncu listesi boşken de açılır.
  const nameOf = (i: number) => players[i]?.name ?? 'Sen'
  // Ağaca giderken araya giren kardan adam hemen kırmızı yanmasın
  const [settled, setSettled] = useState(g.cells)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(g.cells), ERROR_DELAY)
    return () => clearTimeout(timer)
  }, [g.cells])

  const put = (i: number, value: Cell, penalty = 0) =>
    update((d) => {
      d.history.push({ i, was: d.cells[i] })
      d.cells[i] = value
      d.elapsed = (d.elapsed ?? 0) + penalty
      if (d.cells.every((v) => v != null) && !findErrors(d.cells, puzzle.signs).size) {
        d.results.push({ who: d.who, seconds: d.elapsed })
        d.phase = 'end'
      }
    })

  switch (g.phase) {
    case 'setup':
      return (
        <>
          <TopBar title="İkili" />
          {players.length > 1 && (
            <>
              <h2>Kim çözecek?</h2>
              <Choices t="who" value={who} options={players.map((p, i) => ({ value: i, label: p.name }))} onPick={setWho} />
            </>
          )}
          <h3>Zorluk</h3>
          <Choices
            t="level"
            layout="row"
            value={level}
            options={['Kolay', 'Orta', 'Zor'].map((label, value) => ({ value, label }))}
            onPick={setLevel}
          />
          <Panel>
            <h3>Kurallar</h3>
            <p>Her kareye kardan adam ya da yılbaşı ağacı koy.</p>
            <p>Her satırda ve sütunda ikisinden de üçer tane olur.</p>
            <p>Aynı sembolden üç tanesi yan yana ya da üst üste gelemez.</p>
            <p>İki kare arasında = varsa semboller aynı, × varsa farklıdır.</p>
          </Panel>
          <Go
            t="start"
            onClick={() => {
              const next = makePuzzle(level)
              update({ ...initial(), phase: 'solve', puzzle: next, cells: [...next.givens], who: who < players.length ? who : 0 })
            }}
          >
            Başla
          </Go>
          <p>Tek başına oynanır, gece puanına eklenmez. Aynı bulmacayı başkasına verip süreleri yarıştırabilirsiniz.</p>
        </>
      )
    case 'handover':
      return (
        <>
          <TopBar title="İkili" />
          <PassPhone
            to={nameOf(g.who)}
            note="Dokununca süre başlar."
            onReady={() =>
              update((d) => {
                d.phase = 'solve'
                d.elapsed = 0
              })
            }
          />
        </>
      )
    case 'solve': {
      // Düzelen hata hemen söner, yeni hata gecikmeli yanar.
      const before = findErrors(settled, puzzle.signs)
      const errors = new Set([...findErrors(g.cells, puzzle.signs)].filter((i) => before.has(i)))
      return (
        <>
          <TopBar title={players[g.who]?.name ?? 'İkili'} />
          <Clock seconds={g.elapsed ?? 0} onTick={() => update((d) => void (d.elapsed = (d.elapsed ?? 0) + 1))} />
          <div className="duo">
            {g.cells.map((v, i) => (
              <Btn
                key={i}
                t="cell"
                v={i}
                className={cx(errors.has(i) && 'err')}
                disabled={puzzle.givens[i] != null}
                aria-label={`Satır ${Math.floor(i / 6) + 1}, sütun ${(i % 6) + 1}: ${v == null ? 'boş' : LABELS[v]}`}
                onClick={() => put(i, v == null ? 0 : v === 0 ? 1 : null)}
              >
                {v != null && <img src={SYMBOLS[v]} alt="" />}
              </Btn>
            ))}
            {puzzle.signs.map(([a, b, equal]) => (
              <i key={`${a}-${b}`} style={center(a, b)}>
                {equal ? '=' : '×'}
              </i>
            ))}
          </div>
          <p>Bir dokunuş kardan adam, ikinci dokunuş yılbaşı ağacı, üçüncüsü boş.</p>
          <div className="row">
            <Btn
              t="undo"
              disabled={!g.history.length}
              onClick={() =>
                update((d) => {
                  const last = d.history.pop()
                  if (last) d.cells[last.i] = last.was
                })
              }
            >
              Geri al
            </Btn>
            <Btn
              t="clear"
              onClick={() =>
                update((d) => {
                  d.cells = [...puzzle.givens]
                  d.history = []
                })
              }
            >
              Temizle
            </Btn>
            <Btn
              t="hint"
              onClick={() => {
                const [i] = shuffle([...g.cells.keys()].filter((k) => g.cells[k] !== puzzle.solution[k]))
                put(i, puzzle.solution[i], 15)
              }}
            >
              İpucu (+15 sn)
            </Btn>
          </div>
        </>
      )
    }
    case 'end': {
      const rest = [...players.keys()].filter((i) => !g.results.some((r) => r.who === i))
      return (
        <>
          <TopBar title="Çözüldü" />
          <Panel center>
            <p>{nameOf(g.who)}</p>
            <h2>{formatTime(g.results.at(-1)!.seconds)}</h2>
          </Panel>
          <Panel>
            <h3>Bu bulmacadaki süreler</h3>
            {[...g.results]
              .sort((a, b) => a.seconds - b.seconds)
              .map((r) => (
                <div className="top" key={r.who}>
                  <span>{nameOf(r.who)}</span>
                  <b>{formatTime(r.seconds)}</b>
                </div>
              ))}
          </Panel>
          {rest.length > 0 && (
            <>
              <h3>Aynı bulmacayı kim denesin?</h3>
              <Choices
                t="nextPlayer"
                options={rest.map((i) => ({ value: i, label: players[i].name }))}
                onPick={(i) =>
                  update((d) => {
                    d.phase = 'handover'
                    d.who = i
                    d.cells = [...puzzle.givens]
                    d.history = []
                  })
                }
              />
            </>
          )}
          <Go t="again" onClick={() => update(initial())}>
            Yeni bulmaca
          </Go>
          <Ghost t="home" onClick={goHome}>
            Diğer oyunlar
          </Ghost>
        </>
      )
    }
  }
}
