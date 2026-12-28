import { useState } from 'react'
import { formatTime } from '../lib/utils'
import { Btn, Go, Panel } from '../ui'
import { Countdown, HostSkip, OnlineEnd, RoomBar, VoteButtons, Waiting, nameOf, useIsHost, useView } from './parts'
import { run, send } from './room'

function RoleCard({ onSeen }: { onSeen?(): void }) {
  const g = useView().imposter!
  const [open, setOpen] = useState(false)
  return (
    <Panel center>
      <p>Kategori: {g.category}</p>
      <h2>{!open ? 'Kart kapalı' : g.isImposter ? 'Imposter sensin' : g.word}</h2>
      {open && g.isImposter && (
        <p>
          Senin kelimen: <b>{g.similar}</b>
        </p>
      )}
      <p>
        {!open
          ? 'Yanındaki görmesin.'
          : g.isImposter
            ? 'Asıl kelime seninkine benziyor. Çaktırma, diğerlerini dinleyip çöz.'
            : 'Kelimeyi bildiğini belli et ama fazla açık etme.'}
      </p>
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

export function OnlineImposter() {
  const v = useView()
  const isHost = useIsHost()
  const [seen, setSeen] = useState(false)
  const g = v.imposter!

  switch (v.phase) {
    case 'role':
      return (
        <>
          <RoomBar title="Imposter Kim?" />
          <RoleCard onSeen={() => setSeen(true)} />
          {g.ready[v.me] ? (
            <Waiting done={g.ready} />
          ) : (
            <Go t="ready" disabled={!seen} onClick={() => send({ t: 'ready' })}>
              Gördüm, hazırım
            </Go>
          )}
          <HostSkip run="talk">Beklemeden devam et</HostSkip>
        </>
      )
    case 'talk':
      return (
        <>
          <RoomBar title="Konuşma zamanı" />
          <Panel center>
            <p>İlk ipucu</p>
            <h2>{nameOf(v, g.first)}</h2>
            <p>Sırayla tek bir söz söyleyin. İki tur dönün, sonra tartışın.</p>
            <Countdown size={44} format={(s) => (s ? formatTime(s) : 'Süre doldu')} />
          </Panel>
          <RoleCard />
          {isHost ? (
            <Go t="host" v="ballot" onClick={() => run('ballot')}>
              Oylamaya geç
            </Go>
          ) : (
            <p>Oylamayı {nameOf(v, 0)} başlatacak.</p>
          )}
        </>
      )
    case 'vote':
      return (
        <>
          <RoomBar title="Oylama" />
          <h2>Imposter kim?</h2>
          <p>Oyun gizli kalır. Herkes oy verene kadar değiştirebilirsin.</p>
          <VoteButtons />
        </>
      )
    case 'guess':
      return (
        <>
          <RoomBar title="Son şans" />
          <Panel center>
            <p>Yakalandı</p>
            <h2>{nameOf(v, g.caught!)}</h2>
            <p>
              {g.options
                ? 'Kelimeyi bilirsen yine kazanırsın. Tek hakkın var.'
                : 'Imposter şimdi kelimeyi tahmin ediyor. İpucu vermeyin.'}
            </p>
          </Panel>
          {g.options && (
            <div className="buy">
              {g.options.map((w) => (
                <Btn key={w} t="guess" v={w} onClick={() => send({ t: 'guess', word: w })}>
                  {w}
                </Btn>
              ))}
            </div>
          )}
          <HostSkip run="skipGuess">Tahmini bekleme</HostSkip>
        </>
      )
    default: {
      const { imposters, escaped, counts } = g.result!
      return (
        <>
          <RoomBar title="Sonuç" />
          <Panel center>
            <h2>{escaped ? 'Imposter kazandı' : 'Masa kazandı'}</h2>
            <p>
              Imposter: <b>{imposters.map((i) => nameOf(v, i)).join(' ve ')}</b>
            </p>
            <p>
              Kelime: <b>{g.word}</b>
            </p>
            <p>
              {g.caught == null
                ? 'Oylar eşit çıktı, kimse yakalanmadı.'
                : `En çok oy: ${nameOf(v, g.caught)} (${counts[g.caught]})`}
            </p>
            <p>{escaped ? 'Imposter +2 puan' : 'Imposter dışında herkese +1 puan'}</p>
          </Panel>
          <OnlineEnd again="Yeni tur" />
        </>
      )
    }
  }
}
