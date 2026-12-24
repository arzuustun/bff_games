import { useState } from 'react'
import { WordEntry } from '../games/WordPuzzle'
import { usePhysicalKeys } from '../lib/hooks'
import { keyMarks } from '../lib/utils'
import { Keyboard, MarkLegend, Panel, Tiles, guessRows } from '../ui'
import { HostSkip, OnlineEnd, RoomBar, nameOf, useView } from './parts'
import { send } from './room'

/** Herkesin tahminleri; letters: harfler de görünsün */
function Progress({ letters }: { letters?: boolean }) {
  const v = useView()
  const g = v.word!
  return (
    <Panel>
      {g.rows.map((rows, i) =>
        i === g.setter || (!letters && i === v.me) ? null : (
          <div className="top" key={i}>
            <span>{nameOf(v, i)}</span>
            {rows.length ? (
              <span className={letters ? 'mw' : 'mini'}>
                {rows.map((r, k) => (
                  <span key={k}>
                    {r.marks.map((m, c) => (
                      <i key={c} className={m}>
                        {letters && r.word[c]}
                      </i>
                    ))}
                  </span>
                ))}
              </span>
            ) : (
              <span>{v.phase === 'end' ? 'Tahmin yok' : 'Düşünüyor'}</span>
            )}
          </div>
        ),
      )}
    </Panel>
  )
}

function Guessing() {
  const v = useView()
  const g = v.word!
  const [text, setText] = useState('')
  const done = g.rows[v.me]
  const status = g.status[v.me]
  const type = (c: string) => setText((x) => (x.length < g.length ? x + c : x))
  const del = () => setText((x) => x.slice(0, -1))
  const submit = () => {
    if (text.length < g.length) return
    send({ t: 'try', word: text })
    setText('')
  }
  usePhysicalKeys({ onLetter: type, onDelete: del, onEnter: submit }, !status)
  return (
    <>
      <RoomBar title={status ? 'Bitirdin' : `${v.options.tries - done.length} hak kaldı`} />
      {status && (
        <>
          <h2>{status === 'found' ? 'Buldun' : 'Hakkın bitti'}</h2>
          <p>Diğerleri bitirince kelime ve puanlar açılacak.</p>
        </>
      )}
      <Tiles rows={guessRows(done, text, v.options.tries)} width={g.length} />
      {!status && (
        <>
          <MarkLegend />
          <Keyboard marks={keyMarks(done)} onLetter={type} onDelete={del} onEnter={submit} />
        </>
      )}
      {v.players.length > 2 && <Progress />}
      <HostSkip run="endWord">Turu bitir</HostSkip>
    </>
  )
}

export function OnlineWord() {
  const v = useView()
  const g = v.word!
  const mine = v.me === g.setter

  if (v.phase === 'set')
    return mine ? (
      <>
        <RoomBar title="Gizli kelime" />
        <WordEntry
          title="Kelimeni yaz"
          note="4–7 harf, tek kelime. Diğerleri aynı anda çözmeye çalışacak."
          button="Kelimeyi gönder"
          onDone={(word) => send({ t: 'word', word })}
        />
      </>
    ) : (
      <>
        <RoomBar title="Kelime Bulmaca" />
        <Panel center>
          <p>Kelimeyi yazan</p>
          <h2>{nameOf(v, g.setter)}</h2>
          <p>Kelime gelince burada başlayacaksınız.</p>
        </Panel>
        <HostSkip run="begin">Başkası yazsın</HostSkip>
      </>
    )

  if (v.phase === 'play')
    return mine ? (
      <>
        <RoomBar title="Kelime Bulmaca" />
        <Panel center>
          <p>Senin kelimen</p>
          <h2>{g.word}</h2>
          <p>Belli etme, tahminleri buradan izle.</p>
        </Panel>
        <Progress letters />
        <HostSkip run="endWord">Turu bitir</HostSkip>
      </>
    ) : (
      <Guessing />
    )

  const order = g.order!
  return (
    <>
      <RoomBar title="Sonuç" />
      <Panel center>
        <p>Gizli kelime</p>
        <h2>{g.word}</h2>
        <p>
          {order.length
            ? `İlk bulan ${nameOf(v, order[0])}: +3 puan${order.length > 1 ? ', diğer bulanlar +2' : ''}`
            : `Kimse bulamadı. ${nameOf(v, g.setter)} +3 puan`}
        </p>
      </Panel>
      <Progress letters />
      <OnlineEnd again="Yeni kelime" />
    </>
  )
}
