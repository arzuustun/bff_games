import { Go, Panel } from '../ui'
import { maxBid } from './engine'
import { Countdown, OnlineEnd, RoomBar, VoteButtons, nameOf, useView } from './parts'
import { send } from './room'

export function OnlineAuction() {
  const v = useView()
  const g = v.auction!

  if (v.phase === 'best')
    return (
      <>
        <RoomBar title="Oylama" />
        <h2>En iyi liste kimin?</h2>
        <p>{g.gifted && 'Kimse teklif vermeyince kalan ürünler 1 dolara rastgele dağıtıldı. '}Kendi listene oy veremezsin.</p>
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
          <p>En iyi liste</p>
          <h2>{winners.length ? winners.map((i) => nameOf(v, i)).join(' ve ') : 'Oy çıkmadı'}</h2>
          {winners.length > 0 && <p>{counts[winners[0]]} oy, +3 puan</p>}
        </Panel>
        <OnlineEnd again="Yeni açık artırma" />
      </>
    )
  }

  const mine = g.wallets[v.me]
  const left = g.slots - mine.items.length
  const max = maxBid(g.slots, mine)
  const leading = g.bidder === v.me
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
            <p>Satışta</p>
            <div className="big">{g.item}</div>
            <p>
              {g.bidder == null ? (
                'Henüz teklif yok'
              ) : (
                <>
                  En yüksek teklif:{' '}
                  <b>
                    {leading ? 'senin' : nameOf(v, g.bidder)}, ${g.bid}
                  </b>
                </>
              )}
            </p>
            <Countdown size={36} format={(s) => s} />
          </Panel>
          <div className="row">
            {[1, 2, 5].map((n) => (
              <Go key={n} t="bid" v={n} disabled={leading || g.bid + n > max} onClick={() => send({ t: 'bid', amount: g.bid + n })}>
                ${g.bid + n}
              </Go>
            ))}
          </div>
          <p>
            {!left
              ? 'Listen doldu, izliyorsun.'
              : leading
                ? 'En yüksek teklif sende.'
                : `En fazla $${max} verebilirsin. Her boş hak için 1 dolar ayrılır.`}
          </p>
        </>
      )}
      {g.wallets.map((w, i) => (
        <Panel key={i} className="tight">
          <div className="top">
            <b>{nameOf(v, i)}</b>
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
