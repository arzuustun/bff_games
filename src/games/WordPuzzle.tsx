import { useState } from 'react'
import { useGame, usePhysicalKeys } from '../lib/hooks'
import { keyMarks, scoreGuess } from '../lib/utils'
import { useApp } from '../store'
import { Choices, Go, Keyboard, MarkLegend, Panel, RoundEnd, Tiles, TopBar, guessRows } from '../ui'

export const WORD_MIN = 4
export const WORD_MAX = 7

interface State {
  phase: 'setup' | 'write' | 'guess' | 'end'
  setter: number
  tries: number
  word: string
  guesses: string[]
  finder: number | null
}

const initial = (): State => ({ phase: 'setup', setter: 0, tries: 5, word: '', guesses: [], finder: null })

/** Gizli kelime yazma ekranı; çok telefonlu mod da bunu kullanır. */
export function WordEntry({ title, note, button, onDone }: { title: string; note: string; button: string; onDone(word: string): void }) {
  const [text, setText] = useState('')
  const width = Math.max(WORD_MIN, text.length)
  const type = (c: string) => setText((x) => (x.length < WORD_MAX ? x + c : x))
  const del = () => setText((x) => x.slice(0, -1))
  const done = () => text.length >= WORD_MIN && onDone(text)
  usePhysicalKeys({ onLetter: type, onDelete: del, onEnter: done })
  return (
    <>
      <h2>{title}</h2>
      <p>{note}</p>
      <Tiles rows={[{ word: text }]} width={width} />
      <Keyboard onLetter={type} onDelete={del} onEnter={done} />
      <Go t="hide" disabled={text.length < WORD_MIN} onClick={done}>
        {button}
      </Go>
    </>
  )
}

export default function WordPuzzle() {
  const { players, nextSetter, setNextSetter, addScore } = useApp()
  const [g, update] = useGame('word', initial)
  const [text, setText] = useState('')
  const guessers = [...players.keys()].filter((i) => i !== g.setter)
  const turn = guessers[g.guesses.length % guessers.length]

  const start = () => update({ ...initial(), phase: 'write', setter: nextSetter, tries: g.tries })

  const guess = () => {
    if (text.length < g.word.length) return
    const found = text === g.word
    const over = found || g.guesses.length + 1 >= g.tries
    if (over) {
      addScore([found ? turn : g.setter], 2)
      setNextSetter((g.setter + 1) % players.length)
    }
    update((d) => {
      d.guesses.push(text)
      if (found) d.finder = turn
      if (over) d.phase = 'end'
    })
    setText('')
  }
  const type = (c: string) => setText((x) => (x.length < g.word.length ? x + c : x))
  const del = () => setText((x) => x.slice(0, -1))
  usePhysicalKeys({ onLetter: type, onDelete: del, onEnter: guess }, g.phase === 'guess')

  if (g.phase === 'setup')
    return (
      <>
        <TopBar safe title="Kelime Bulmaca" />
        <h2>Kelimeyi kim yazacak?</h2>
        <Choices t="setter" value={nextSetter} options={players.map((p, i) => ({ value: i, label: p.name }))} onPick={setNextSetter} />
        <h3>Kaç tahmin hakkı?</h3>
        <Choices
          t="tries"
          layout="row"
          value={g.tries}
          options={[4, 5, 6].map((n) => ({ value: n, label: n }))}
          onPick={(n) => update((d) => void (d.tries = n))}
        />
        <Go t="start" onClick={start}>
          Başla
        </Go>
      </>
    )

  if (g.phase === 'write')
    return (
      <>
        <TopBar title="Gizli kelime" />
        <WordEntry
          title={`${players[g.setter].name}, kelimeni yaz`}
          note="4–7 harf, tek kelime. Kimse ekrana bakmasın."
          button="Kelimeyi gizle"
          onDone={(word) =>
            update((d) => {
              d.word = word
              d.phase = 'guess'
            })
          }
        />
      </>
    )

  if (g.phase === 'guess') {
    const done = g.guesses.map((word) => ({ word, marks: scoreGuess(word, g.word) }))
    return (
      <>
        <TopBar title={`${g.tries - g.guesses.length} hak kaldı`} />
        <h2>Sıra: {players[turn].name}</h2>
        <Tiles rows={guessRows(done, text, g.tries)} width={g.word.length} />
        <MarkLegend />
        <Keyboard marks={keyMarks(done)} onLetter={type} onDelete={del} onEnter={guess} />
      </>
    )
  }

  return (
    <>
      <TopBar safe title="Sonuç" />
      <Panel center>
        <p>Gizli kelime</p>
        <h2>{g.word}</h2>
        <p>
          {g.finder != null
            ? `${players[g.finder].name} ${g.guesses.length}. tahminde buldu: +2 puan`
            : `Kimse bulamadı. ${players[g.setter].name} +2 puan`}
        </p>
      </Panel>
      <RoundEnd again={`Sıradaki yazar: ${players[nextSetter].name}`} onAgain={start} />
    </>
  )
}
