import { useState } from 'react'
import { CATS } from '../data'
import { useGame, usePhysicalKeys } from '../lib/hooks'
import { cx, isLetters, type Mark, random, shuffle, upper } from '../lib/utils'
import { useApp } from '../store'
import { Btn, Choices, Ghost, Go, Keyboard, Panel, RoundEnd, TopBar } from '../ui'
import { MAX_WRONG, Snowman } from './Snowman'

const MAX_LENGTH = 14

interface State {
  phase: 'setup' | 'write' | 'guess' | 'end'
  /** null: kelimeyi uygulama seçti, herkes oynuyor */
  setter: number | null
  category: string
  word: string
  letters: string[]
  offset: number
  finder: number | null
}

const initial = (): State => ({ phase: 'setup', setter: null, category: '', word: '', letters: [], offset: 0, finder: null })
const wrongCount = (word: string, letters: string[]) => letters.filter((c) => !word.includes(c)).length

const SecretWord = ({ word, letters, reveal }: { word: string; letters: string[]; reveal?: boolean }) => (
  <div className="word">
    {word.split(' ').map((part, w) => (
      <span key={w}>
        {[...part].map((c, i) => {
          const known = letters.includes(c)
          return (
            <i key={i} className={cx(!known && 'miss')}>
              {(known || reveal) && c}
            </i>
          )
        })}
      </span>
    ))}
  </div>
)

export default function Hangman() {
  const { players, nextSetter, setNextSetter, addScore, pick } = useApp()
  const [g, update] = useGame('hangman', initial)
  const [text, setText] = useState('')
  const guessers = [...players.keys()].filter((i) => i !== g.setter)
  const turn = guessers[(g.letters.length + g.offset) % guessers.length]
  const wrong = wrongCount(g.word, g.letters)

  const write = () => {
    setText('')
    update({ ...initial(), phase: 'write', setter: nextSetter })
  }
  const auto = () => {
    const category = shuffle(Object.keys(CATS))[0]
    const pool = CATS[category].filter((w) => w.length <= MAX_LENGTH && isLetters(upper(w).replaceAll(' ', '')))
    update({ ...initial(), phase: 'guess', category, word: upper(pick(pool)), offset: random(players.length) })
  }
  const hide = () => {
    const word = text.trim()
    if (word.length < 3) return
    update((d) => {
      d.word = word
      d.phase = 'guess'
    })
  }
  const type = (c: string) => setText((x) => (x.length < MAX_LENGTH ? x + c : x))
  const space = () => setText((x) => (x && !x.endsWith(' ') && x.length < MAX_LENGTH - 1 ? `${x} ` : x))
  const del = () => setText((x) => x.slice(0, -1))

  const guess = (c: string) => {
    if (g.letters.includes(c)) return
    const letters = [...g.letters, c]
    const found = [...g.word].every((x) => x === ' ' || letters.includes(x))
    const lost = wrongCount(g.word, letters) >= MAX_WRONG
    if (found) addScore([turn], 2)
    else if (lost && g.setter != null) addScore([g.setter], 2)
    if ((found || lost) && g.setter != null) setNextSetter((g.setter + 1) % players.length)
    update((d) => {
      d.letters = letters
      if (found) d.finder = turn
      if (found || lost) d.phase = 'end'
    })
  }

  usePhysicalKeys(
    g.phase === 'write' ? { onLetter: type, onDelete: del, onEnter: hide, onSpace: space } : { onLetter: guess },
    g.phase === 'write' || g.phase === 'guess',
  )

  switch (g.phase) {
    case 'setup':
      return (
        <>
          <TopBar safe title="Adam Asmaca" />
          <h2>Kelimeyi kim yazacak?</h2>
          <p>Yazan kişi oynamaz, kelime bulunamazsa 2 puan alır. Masanın {MAX_WRONG} yanlış hakkı var.</p>
          <Choices t="setter" value={nextSetter} options={players.map((p, i) => ({ value: i, label: p.name }))} onPick={setNextSetter} />
          <Go t="start" onClick={write}>
            {players[nextSetter].name} yazsın
          </Go>
          <Ghost t="auto" onClick={auto}>
            Kelimeyi uygulama seçsin
          </Ghost>
        </>
      )
    case 'write':
      return (
        <>
          <TopBar title="Gizli kelime" />
          <h2>{players[g.setter!].name}, kelimeni yaz</h2>
          <p>3–14 karakter, iki kelime de olur. Kimse ekrana bakmasın.</p>
          <Panel className="lot short">
            <div className="big">{text || '...'}</div>
          </Panel>
          <Keyboard onLetter={type} onDelete={del} onEnter={hide} />
          <Btn t="space" onClick={space}>
            Boşluk
          </Btn>
          <Go t="hide" disabled={text.trim().length < 3} onClick={hide}>
            Kelimeyi gizle
          </Go>
        </>
      )
    case 'guess': {
      const marks = Object.fromEntries(g.letters.map((c): [string, Mark] => [c, g.word.includes(c) ? 'y' : 'n']))
      return (
        <>
          <TopBar title={`${MAX_WRONG - wrong} yanlış hakkı kaldı`} />
          <h2>Sıra: {players[turn].name}</h2>
          {g.category && <p>Kategori: {g.category}</p>}
          <Snowman wrong={wrong} />
          <SecretWord word={g.word} letters={g.letters} />
          <Keyboard marks={marks} onLetter={guess} lockUsed />
        </>
      )
    }
    case 'end':
      return (
        <>
          <TopBar safe title="Sonuç" />
          <Panel center>
            <h2>{g.finder != null ? 'Kardan adam kurtuldu' : 'Kardan adam eridi'}</h2>
            <Snowman wrong={wrong} />
            <SecretWord word={g.word} letters={g.letters} reveal />
            <p>
              {g.finder != null
                ? `${players[g.finder].name} son harfi buldu: +2 puan`
                : g.setter != null
                  ? `Kimse bulamadı. ${players[g.setter].name} +2 puan`
                  : 'Kimse bulamadı, puan yok'}
            </p>
          </Panel>
          {g.setter != null ? (
            <RoundEnd again={`Sıradaki yazar: ${players[nextSetter].name}`} onAgain={write} />
          ) : (
            <RoundEnd again="Yeni kelime" onAgain={auto} />
          )}
        </>
      )
  }
}
