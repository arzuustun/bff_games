import { useState } from 'react'
import { NIGHT_ASK, ROLE_NAMES, ROLE_NOTES } from '../lib/vampire'
import { cx } from '../lib/utils'
import { Btn, Go, Panel } from '../ui'
import { HostSkip, OnlineEnd, RoomBar, Waiting, nameOf, useIsHost, useView } from './parts'
import { run, send } from './room'

/** Rol kartı kapalı durur; yanındaki görmesin */
function RoleCard({ onSeen }: { onSeen?(): void }) {
  const v = useView()
  const g = v.vampire!
  const [open, setOpen] = useState(false)
  return (
    <Panel center>
      <h2>{open ? ROLE_NAMES[g.role] : 'Kart kapalı'}</h2>
      {open && <p>{ROLE_NOTES[g.role]}</p>}
      {open && g.mates && g.mates.length > 0 && <p>Diğer vampir: {g.mates.map((m) => nameOf(v, m.who)).join(', ')}</p>}
      {open && g.seen && (
        <p>
          Gördüğün: <b>{nameOf(v, g.seen.who)}</b> {g.seen.vampire ? 'vampir' : 'vampir değil'}.
        </p>
      )}
      <Btn
        t="show"
        onClick={() => {
          setOpen(!open)
          onSeen?.()
        }}
      >
        {open ? 'Kartı kapat' : 'Kartımı göster'}
      </Btn>
    </Panel>
  )
}

const Ghosted = () => (
  <Panel center>
    <h2>Öldün</h2>
    <p>Sessizce izle. Rolünü ve gördüklerini kimseye söyleme.</p>
  </Panel>
)

export function OnlineVampire() {
  const v = useView()
  const isHost = useIsHost()
  const [seen, setSeen] = useState(false)
  const g = v.vampire!
  const alive = g.alive[v.me]

  switch (v.phase) {
    case 'role':
      return (
        <>
          <RoomBar title="Vampir Köylü" />
          <RoleCard onSeen={() => setSeen(true)} />
          {g.ready[v.me] ? (
            <Waiting done={g.ready} />
          ) : (
            <Go t="ready" disabled={!seen} onClick={() => send({ t: 'ready' })}>
              Gördüm, hazırım
            </Go>
          )}
          <HostSkip run="talk">Beklemeden gece olsun</HostSkip>
        </>
      )
    case 'night': {
      const picked = g.myPick
      return (
        <>
          <RoomBar title={`${g.night}. gece`} />
          {!alive ? (
            <Ghosted />
          ) : (
            <>
              <Panel center>
                <p>Ekranını kimseye gösterme · {ROLE_NAMES[g.role]}</p>
                <h3>{NIGHT_ASK[g.role]}</h3>
                {g.mates?.map((m) => (
                  <p key={m.who}>
                    {nameOf(v, m.who)}: {m.pick == null ? 'henüz seçmedi' : nameOf(v, m.pick)}
                  </p>
                ))}
                {g.seen && (
                  <h2>
                    {nameOf(v, g.seen.who)} {g.seen.vampire ? 'vampir' : 'vampir değil'}
                  </h2>
                )}
              </Panel>
              <div className="buy">
                {g.targets!.map((i) => (
                  <Btn
                    key={i}
                    t="target"
                    v={i}
                    className={cx(picked === i && 'on')}
                    disabled={picked != null && picked !== i}
                    onClick={() => send({ t: 'night', to: i })}
                  >
                    {nameOf(v, i)}
                  </Btn>
                ))}
              </div>
            </>
          )}
          <Waiting done={g.acted!} />
          <HostSkip run="skipNight">Beklemeden sabah olsun</HostSkip>
        </>
      )
    }
    case 'day':
      return (
        <>
          <RoomBar title={`${g.night}. gün`} />
          <Panel center>
            <p>Sabah oldu</p>
            <h2>{g.victim == null ? 'Kimse ölmedi' : `${nameOf(v, g.victim)} öldü`}</h2>
            <p>Tartışın. Ölenler konuşamaz.</p>
          </Panel>
          {alive ? <RoleCard /> : <Ghosted />}
          {isHost ? (
            <Go t="host" v="ballot" onClick={() => run('ballot')}>
              Oylamaya geç
            </Go>
          ) : (
            <p>Oylamayı {nameOf(v, 0)} başlatacak.</p>
          )}
        </>
      )
    case 'hang':
      return (
        <>
          <RoomBar title="Köy oylaması" />
          {alive ? (
            <>
              <h2>Kimi asalım?</h2>
              <div className="buy">
                {[...g.alive.keys(), -1]
                  .filter((i) => i === -1 || (g.alive[i] && i !== v.me))
                  .map((i) => (
                    <Btn
                      key={i}
                      t="vote"
                      v={i}
                      className={cx(v.myVote === i && 'on')}
                      aria-pressed={v.myVote === i}
                      onClick={() => send({ t: 'vote', to: i })}
                    >
                      {i === -1 ? 'Kimseyi asma' : nameOf(v, i)}
                    </Btn>
                  ))}
              </div>
            </>
          ) : (
            <Ghosted />
          )}
          <Waiting done={v.voted!} />
          <HostSkip run="count">Beklemeden oylamayı bitir</HostSkip>
        </>
      )
    case 'verdict':
      return (
        <>
          <RoomBar title="Karar" />
          <Panel center>
            <p>{g.hanged == null ? 'Köy kimseyi asmadı' : nameOf(v, g.hanged)}</p>
            <h2>{g.hanged == null ? 'Gece yaklaşıyor' : g.hangedWasVampire ? 'Vampirdi!' : 'Vampir değildi'}</h2>
          </Panel>
          {isHost ? (
            <Go t="host" v="nextNight" onClick={() => run('nextNight')}>
              {g.winner ? 'Sonucu göster' : 'Gece olsun'}
            </Go>
          ) : (
            <p>{nameOf(v, 0)} devam edecek.</p>
          )}
        </>
      )
    default:
      return (
        <>
          <RoomBar title="Sonuç" />
          <Panel center>
            <h2>{g.winner === 'village' ? 'Köy kazandı' : 'Vampirler kazandı'}</h2>
            <p>{g.winner === 'village' ? 'Vampir olmayan herkese +1 puan' : 'Vampirlere +3 puan'}</p>
            {v.players.map((p, i) => (
              <p key={i} className={g.alive[i] ? undefined : 'dead'}>
                {p.name}: <b>{ROLE_NAMES[g.roles![i]]}</b>
              </p>
            ))}
          </Panel>
          <OnlineEnd again="Yeni köy" />
        </>
      )
  }
}
