import qrcode from 'qrcode-generator'
import { useMemo, useState } from 'react'
import { CATS } from '../data'
import { TALK_TIMES, imposterCounts, maxImposters } from '../lib/imposter'
import { TopicPicker } from '../games/AuctionParts'
import { GAMES, ONLINE_GAMES, ONLINE_MIN, gameById } from '../games/meta'
import { useApp } from '../store'
import { Avatar, Btn, Choices, Ghost, Go, Panel, ScoreBoard, Stepper } from '../ui'
import { MIXED } from './engine'
import { RoomBar, nameOf, useIsHost, useView } from './parts'
import { changeSeats, join, kick, leave, run, setGame, setOption, useRoom } from './room'

/** Linkle gelen ama henüz katılmamış telefon */
export function JoinScreen() {
  const { info, known, joining, error, closed, connected } = useRoom()
  const { myName, setMyName } = useApp()
  const [empty, setEmpty] = useState(false)

  if (closed)
    return (
      <Panel center>
        <h2>Oda kapatıldı</h2>
        <p>Yeni bir oda için yeni linke ihtiyacınız var.</p>
        <Go t="exit" onClick={leave}>
          Ana sayfa
        </Go>
      </Panel>
    )

  return (
    <>
      <Panel>
        <p>{info ? `${info.host} seni çağırıyor` : 'Oda aranıyor...'}</p>
        <h2>{info ? gameById(info.game).title : 'Odaya katıl'}</h2>
        {!info && <p>Odayı açan kişinin telefonunda oyun açık ve ekranda olmalı.</p>}
        {info && (
          <p>
            Odada {info.joined}/{info.seats} kişi var.
          </p>
        )}
        {known ? (
          <p>Odaya yeniden bağlanılıyor...</p>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              setEmpty(!myName.trim())
              if (myName.trim()) join(myName.trim())
            }}
          >
            <label htmlFor="name">İsmin</label>
            <input
              id="name"
              maxLength={16}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="go"
              value={myName}
              onChange={(e) => setMyName(e.target.value)}
            />
            <Go t="join" type="submit" disabled={!info || joining}>
              {joining ? 'Katılıyor...' : 'Odaya katıl'}
            </Go>
          </form>
        )}
        {(empty || error) && (
          <p className="msg" role="status">
            {empty ? 'Önce ismini yaz.' : error}
          </p>
        )}
      </Panel>
      {connected && !info && <p>Oda bulunamazsa oda sahibinin uygulamasının açık olduğundan emin olun.</p>}
      <Ghost t="exit" onClick={leave}>
        Ana sayfa
      </Ghost>
    </>
  )
}

function Invite() {
  const link = useRoom((s) => s.link)
  const v = useView()
  const [copied, setCopied] = useState('')
  const qr = useMemo(() => {
    const q = qrcode(0, 'M')
    q.addData(link)
    q.make()
    return q.createDataURL(6, 12)
  }, [link])
  const text = `${nameOf(v, 0)} seni ${gameById(v.game).title} oynamaya çağırıyor: ${link}`
  return (
    <>
      <img className="qr" src={qr} alt="Odaya katılma QR kodu" />
      <p>Arkadaşların kamerayla okutsun ya da linki gönder.</p>
      <input id="link" readOnly aria-label="Oda linki" value={link} onFocus={(e) => e.target.select()} />
      <div className="row">
        <Btn
          t="copy"
          onClick={() =>
            navigator.clipboard.writeText(link).then(
              () => setCopied('Kopyalandı'),
              () => setCopied('Linki elle kopyala'),
            )
          }
        >
          {copied || 'Linki kopyala'}
        </Btn>
        <a className="wa" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text)}`}>
          WhatsApp ile gönder
        </a>
      </div>
    </>
  )
}

function GameOptions() {
  const { game, options, players, seats } = useView()
  const same = (list: string[]) => list.map((x) => ({ value: x, label: x }))
  if (game === 'vampire') return <p>Roller herkesin kendi ekranında gizli görünür. 7 kişiden itibaren iki vampir olur.</p>
  if (game === 'word')
    return (
      <>
        <h3>Tahmin hakkı</h3>
        <Choices
          t="tries"
          layout="row"
          value={options.tries}
          options={[4, 5, 6].map((n) => ({ value: n, label: n }))}
          onPick={(n) => setOption('tries', n)}
        />
      </>
    )
  if (game === 'auction')
    return (
      <>
        <h3>Konu</h3>
        <p>
          Seçili: <b>{options.topic.title}</b>
        </p>
        <TopicPicker players={seats} selected={options.topic.title} onPick={(x) => setOption('topic', x)} />
        <h3>"İstemiyorum" denebilsin mi?</h3>
        <Choices
          t="pass"
          layout="row"
          value={options.pass ? 1 : 0}
          options={[
            { value: 1, label: 'Evet' },
            { value: 0, label: 'Hayır' },
          ]}
          onPick={(x) => setOption('pass', x === 1)}
        />
        <p>
          {options.pass
            ? 'Herkes ürünü geçebilir. Kimse teklif vermezse ürün sonra yeniden çıkar.'
            : 'Her ürün satılır: sıra kimde başlıyorsa en az 1 dolar vermek zorunda.'}
        </p>
      </>
    )
  return (
    <>
      <h3>Kaç imposter?</h3>
      <Choices
        t="count"
        layout="row"
        value={Math.min(options.imposters, maxImposters(seats))}
        options={imposterCounts(seats)}
        onPick={(n) => setOption('imposters', n)}
      />
      <h3>Konuşma süresi</h3>
      <Choices t="minutes" value={options.minutes} options={TALK_TIMES} onPick={(n) => setOption('minutes', n)} />
      <h3>Imposter'a ipucu verilsin mi?</h3>
      <Choices
        t="hint"
        layout="row"
        value={options.hint ? 1 : 0}
        options={[
          { value: 1, label: 'Evet' },
          { value: 0, label: 'Hayır' },
        ]}
        onPick={(x) => setOption('hint', x === 1)}
      />
      <p>{options.hint ? 'Imposter benzer bir kelime görür.' : 'Imposter yalnızca kategoriyi görür.'}</p>
      <h3>Kategori</h3>
      <Choices
        t="category"
        value={options.category}
        options={same([MIXED, ...Object.keys(CATS)])}
        onPick={(x) => setOption('category', x)}
      />
      {players.length > 5 && (
        <>
          <h3>Imposter sayısı</h3>
          <Choices
            t="imposters"
            value={options.imposters}
            options={[1, 2].map((n) => ({ value: n, label: `${n} imposter` }))}
            onPick={(n) => setOption('imposters', n)}
          />
        </>
      )}
    </>
  )
}

export function Lobby() {
  const v = useView()
  const isHost = useIsHost()
  const { opening, failed } = useRoom()
  const n = v.players.length
  const min = ONLINE_MIN[v.game]

  if (failed)
    return (
      <Panel center>
        <h2>Oda açılamadı</h2>
        <p>Bağlantı sunucularına ulaşılamadı. İnternetini kontrol edip yeniden dene. Olmazsa tek telefonla oynayabilirsiniz.</p>
        <Go t="exit" onClick={leave}>
          Geri dön
        </Go>
      </Panel>
    )

  return (
    <>
      <RoomBar title="Lobi" />
      <Panel>
        <h2>
          {n}/{v.seats} kişi geldi
        </h2>
        <div className="chips">
          {v.players.map((p, i) => {
            const canKick = isHost && i > 0
            return (
              <Btn
                key={p.name}
                t="kick"
                v={i}
                disabled={!canKick}
                aria-label={canKick ? `${p.name}, odadan çıkar` : undefined}
                onClick={() => kick(i)}
              >
                <Avatar name={p.name} color={i} />
                <span>
                  {p.name}
                  {i === v.me && ' (sen)'}
                  <small>
                    {!p.online ? 'Çevrimdışı' : canKick ? 'Çıkarmak için dokun' : i ? `${p.score} puan` : 'Oda sahibi'}
                  </small>
                </span>
              </Btn>
            )
          })}
        </div>
        {!isHost ? (
          <p>{nameOf(v, 0)} oyunu başlatınca burada açılacak. Ekranı kapatma.</p>
        ) : opening ? (
          <p>Oda açılıyor...</p>
        ) : (
          <Invite />
        )}
      </Panel>
      {isHost ? (
        <>
          <h3>Oyun</h3>
          <Choices
            t="game"
            value={v.game}
            options={GAMES.flatMap((g) => ONLINE_GAMES.filter((id) => id === g.id).map((id) => ({ value: id, label: g.title })))}
            onPick={setGame}
          />
          <h3>Kaç kişi oynayacak?</h3>
          <Stepper t="seats" label="Kişi sayısını" value={v.seats} onStep={changeSeats} />
          <GameOptions />
          <Go t="host" v="begin" disabled={n < min} onClick={() => run('begin')}>
            {n < min ? `En az ${min} kişi gerekiyor` : n < v.seats ? `${n} kişiyle başla` : 'Oyunu başlat'}
          </Go>
          <p>Oyunu senin telefonun yönetiyor. Oyun sürerken bu sayfayı kapatma, başka uygulamaya geçme.</p>
        </>
      ) : (
        <>
          <h3>{gameById(v.game).title}</h3>
          <ScoreBoard title="Oda puanları" players={v.players} />
        </>
      )}
    </>
  )
}
