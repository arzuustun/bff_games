import type { ReactNode } from 'react'
import { secondsLeft, useNow } from '../lib/hooks'
import { cx } from '../lib/utils'
import { Btn, ConfirmBtn, Ghost, Go, ScoreBoard } from '../ui'
import { leave, run, send, useRoom } from './room'
import type { HostCommand, View } from './types'

export const useView = () => useRoom((s) => s.view)!
export const useIsHost = () => useRoom((s) => s.role === 'host')
export const nameOf = (v: View, i: number) => v.players[i]?.name ?? '?'

export function RoomBar({ title }: { title: ReactNode }) {
  const { connected, opening, failed, hostOnline } = useRoom()
  const isHost = useIsHost()
  const v = useView()
  return (
    <>
      <div className="top">
        <h3>{title}</h3>
        <div className="top-actions">
          {/* Oyun sürerken yanlışlıkla basılırsa tur herkes için biter, o yüzden onay ister. Sonuç ekranında kendi düğmesi var. */}
          {isHost && v.phase !== 'lobby' && v.phase !== 'end' && (
            <ConfirmBtn t="tolobby" className="ghost" ask="Tur bitsin mi?" onConfirm={() => run('lobby')}>
              Lobiye dön
            </ConfirmBtn>
          )}
          <ConfirmBtn t="leave" className="ghost" ask={isHost ? 'Oda kapansın mı?' : 'Emin misin? Çık'} onConfirm={leave}>
            {isHost ? 'Odayı kapat' : 'Odadan çık'}
          </ConfirmBtn>
        </div>
      </div>
      {!connected && !opening && !failed ? (
        <p className="bar2" role="status">
          Bağlantı koptu, yeniden bağlanıyor. İnternetini kontrol et.
        </p>
      ) : (
        !isHost &&
        !hostOnline && (
          <p className="bar2" role="status">
            {nameOf(v, 0)} (oda sahibi) çevrimdışı. O dönünce oyun kaldığı yerden sürer.
          </p>
        )
      )}
    </>
  )
}

/** Yalnızca oda sahibinde görünen, beklemeyi atlayan düğme */
export const HostSkip = ({ run: c, children }: { run: HostCommand; children: ReactNode }) =>
  useIsHost() ? (
    <Ghost t="host" v={c} onClick={() => run(c)}>
      {children}
    </Ghost>
  ) : null

export function Waiting({ done }: { done: boolean[] }) {
  const v = useView()
  const names = done.flatMap((d, i) => (d ? [] : [nameOf(v, i)]))
  return <p>Beklenen: {names.length ? `${names.join(', ')}.` : 'kimse yok.'}</p>
}

export function Countdown({ format, size }: { format(seconds: number): ReactNode; size: number }) {
  const end = useRoom((s) => s.end)
  return (
    <div className="big timer" style={{ fontSize: size }}>
      {format(secondsLeft(end, useNow(250)))}
    </div>
  )
}

export function VoteButtons({ label }: { label?(i: number): ReactNode }) {
  const v = useView()
  return (
    <>
      <div className="buy">
        {v.players.map(
          (p, i) =>
            i !== v.me && (
              <Btn
                key={i}
                t="vote"
                v={i}
                className={cx(v.myVote === i && 'on')}
                aria-pressed={v.myVote === i}
                onClick={() => send({ t: 'vote', to: i })}
              >
                {p.name}
                {label?.(i)}
              </Btn>
            ),
        )}
      </div>
      <Waiting done={v.voted!} />
      <HostSkip run="count">Beklemeden oylamayı bitir</HostSkip>
    </>
  )
}

export function OnlineEnd({ again }: { again: string }) {
  const v = useView()
  return (
    <>
      <ScoreBoard title="Oda puanları" players={v.players} />
      {useIsHost() ? (
        <>
          <Go t="host" v="begin" onClick={() => run('begin')}>
            {again}
          </Go>
          <Ghost t="host" v="lobby" onClick={() => run('lobby')}>
            Lobiye dön, oyun değiştir
          </Ghost>
        </>
      ) : (
        <p>Sıradaki turu {nameOf(v, 0)} başlatacak.</p>
      )}
    </>
  )
}
