import { JudgeButtons, ListCards } from '../games/AuctionParts'
import { Btn, Go, Panel } from '../ui'
import { maxBid } from './engine'
import { HostSkip, OnlineEnd, RoomBar, VoteButtons, nameOf, useIsHost, useView } from './parts'
import { callJudge, run, send } from './room'

function Lists({ names }: { names: string[] }) {
  const v = useView()
  const g = v.auction!
  const isHost = useIsHost()
  return (
    <>
      <RoomBar title="Listeler hazır" />
      <h2>En iyi liste kimin?</h2>
      <p>
        {v.options.topic.goal} {g.gifted && 'Kimse teklif vermeyince kalan ürünler 1 dolara rastgele dağıtıldı.'}
      </p>
      {isHost ? (
        <JudgeButtons busy={g.judging} failure={g.failure} onJudge={() => void callJudge()} onVote={() => run('tableVote')} />
      ) : (
        <p role="status">
          {g.judging ? 'Hakem düşünüyor, resimler çiziliyor...' : `${nameOf(v, 0)} hakemi çağıracak ya da oylamayı başlatacak.`}
        </p>
      )}
      <ListCards names={names} wallets={g.wallets} pictures={g.pictures} waiting={g.judging} />
    </>
  )
}

export function OnlineAuction() {
  const v = useView()
  const g = v.auction!

  const names = v.players.map((p) => p.name)

  if (v.phase === 'lists') return <Lists names={names} />

  if (v.phase === 'best')
    return (
      <>
        <RoomBar title="Oylama" />
        <h2>En iyi liste kimin?</h2>
        <p>{v.options.topic.goal} Kendi listene oy veremezsin.</p>
        <VoteButtons
          label={(i) =>
            g.wallets[i].items.map((x) => (
              <small key={x.name}>
                {x.name}, ${x.price}
              </small>
            ))
          }
        />
      </>
    )

  if (v.phase === 'end') {
    const { winners, counts } = g.result!
    return (
      <>
        <RoomBar title="Sonuç" />
        <Panel center>
          <p>{g.verdict ? 'Hakemin kararı' : 'En iyi liste'}</p>
          <h2>{winners.length ? winners.map((i) => nameOf(v, i)).join(' ve ') : 'Oy çıkmadı'}</h2>
          {g.verdict ? <p>{g.verdict.reason} +3 puan</p> : winners.length > 0 && <p>{counts[winners[0]]} oy, +3 puan</p>}
        </Panel>
        <ListCards names={names} wallets={g.wallets} pictures={g.pictures} verdict={g.verdict} />
        <OnlineEnd again="Yeni açık artırma" />
      </>
    )
  }

  const mine = g.wallets[v.me]
  const left = g.slots - mine.items.length
  const max = maxBid(g.slots, mine)
  const myTurn = g.turn === v.me
  const forced = g.bidder == null && !v.options.pass
  const who = nameOf(v, g.turn)
  return (
    <>
      <RoomBar title={`$${mine.money} paran, ${left} hakkın var`} />
      {v.phase === 'sold' && g.last ? (
        <Panel className="lot">
          <p>{g.last.buyer == null ? 'Kimse istemedi' : 'Satıldı'}</p>
          <div className="big">{g.last.name}</div>
          <p>{g.last.buyer == null ? 'Sonra yeniden çıkabilir.' : `${nameOf(v, g.last.buyer)}, $${g.last.price}`}</p>
        </Panel>
      ) : (
        <>
          <Panel className="lot">
            <p>{v.options.topic.goal}</p>
            <div className="big">{g.item}</div>
            <p>
              {g.bidder == null ? (
                'Henüz teklif yok'
              ) : (
                <>
                  En yüksek teklif:{' '}
                  <b>
                    {g.bidder === v.me ? 'senin' : nameOf(v, g.bidder)}, ${g.bid}
                  </b>
                </>
              )}
            </p>
          </Panel>
          <h2 role="status">{myTurn ? 'Sıra sende' : `Sıra: ${who}`}</h2>
          {myTurn && (
            <>
              <div className="row">
                {[1, 2, 5].map((n) => (
                  <Go key={n} t="bid" v={n} disabled={g.bid + n > max} onClick={() => send({ t: 'bid', amount: g.bid + n })}>
                    ${g.bid + n}
                  </Go>
                ))}
              </div>
              {!forced && (
                <Btn t="pass" className="ghost" onClick={() => send({ t: 'pass' })}>
                  {v.options.pass ? 'İstemiyorum' : 'Artırmıyorum'}
                </Btn>
              )}
            </>
          )}
          <p>
            {!left
              ? 'Listen doldu, izliyorsun.'
              : myTurn
                ? `${forced ? 'Bu ürünü sen açıyorsun. ' : ''}En fazla $${max} verebilirsin. Her boş hak için 1 dolar ayrılır.`
                : g.out[v.me]
                  ? 'Bu üründen çekildin.'
                  : g.starter === v.me
                    ? 'Bu ürünü sen başlattın.'
                    : `Bu ürünü ${nameOf(v, g.starter)} başlattı.`}
          </p>
          {/* Yalnızca bağlantısı kopan oyuncu için: yoksa açık artırma tıkanır. */}
          {!myTurn && !v.players[g.turn].online && <HostSkip run="skipTurn">{who} çevrimdışı, sırasını geç</HostSkip>}
        </>
      )}
      {g.wallets.map((w, i) => (
        <Panel key={i} className="tight">
          <div className="top">
            <b>
              {i + 1}. {nameOf(v, i)}
              {v.phase === 'bid' && (g.turn === i ? ' · sırada' : g.out[i] ? ' · geçti' : '')}
            </b>
            <span>
              ${w.money}, {w.items.length}/{g.slots}
            </span>
          </div>
          {w.items.map((x) => (
            <div className="top" key={x.name}>
              <span>{x.name}</span>
              <span>${x.price}</span>
            </div>
          ))}
        </Panel>
      ))}
    </>
  )
}
