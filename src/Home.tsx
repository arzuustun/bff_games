import { type FormEvent, useRef, useState } from 'react'
import hero from './assets/hero.svg'
import manyPhones from './assets/many-phones.svg'
import onePhone from './assets/one-phone.svg'
import { GAMES, type GameMeta, ONLINE_GAMES, ONLINE_MIN, type OnlineGameId } from './games/meta'
import { Snowman } from './games/Snowman'
import { useNow } from './lib/hooks'
import { clamp, cx } from './lib/utils'
import { canHost, createRoom, forgetRoom, resumeRoom, savedRoom } from './online/room'
import { MAX_PLAYERS, type Mode, nameTaken, useApp } from './store'
import { Avatar, Btn, ConfirmBtn, Go, Panel, Stepper } from './ui'

function Hero() {
  const now = new Date(useNow())
  const today = now.getMonth() === 0 && now.getDate() === 1
  const s = Math.floor((new Date(now.getFullYear() + 1, 0, 1).getTime() - now.getTime()) / 1000)
  const two = (n: number) => String(n).padStart(2, '0')
  return (
    <header id="hero">
      <img src={hero} alt="" />
      <div>
        {!today && <p>Yeni yıla kalan süre</p>}
        <h1>
          {today
            ? 'Mutlu yıllar!'
            : `${Math.floor(s / 86400)} gün ${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`}
        </h1>
      </div>
    </header>
  )
}

const MODES: {
  id: Mode
  title: string
  short: string
  desc: string
  icon: string
}[] = [
  {
    id: 'one',
    title: 'Tek telefon',
    short: 'Tek telefon',
    desc: 'Telefon elden ele dolaşır. Dokuz oyunun hepsi var.',
    icon: onePhone,
  },
  {
    id: 'net',
    title: 'Herkes kendi telefonundan',
    short: 'Kendi telefonundan',
    desc: 'Oda aç, linki paylaş. Herkes ismini girip kendi ekranından oynar.',
    icon: manyPhones,
  },
]

const GameCard = ({ game, note, wide, onClick }: { game: GameMeta; note?: string; wide?: boolean; onClick(): void }) => (
  <Btn t="open" v={game.id} className={cx('game', game.card, wide && 'wide')} onClick={onClick}>
    {game.icon ? <img src={game.icon} alt="" /> : <Snowman wrong={0} icon />}
    <span>
      <b>{game.title}</b>
      {game.desc}
      {note && <span className="need">{note}</span>}
    </span>
  </Btn>
)

function PlayerRow({ index, onRemove, onMessage }: { index: number; onRemove(): void; onMessage(m: string): void }) {
  const { players, renamePlayer } = useApp()
  const player = players[index]
  const rename = (input: HTMLInputElement) => {
    const name = input.value.trim()
    if (name && name !== player.name && !nameTaken(players, name, index)) {
      renamePlayer(index, name)
      return onMessage('')
    }
    input.value = player.name
    if (name && name !== player.name) onMessage(`${name} zaten listede.`)
  }
  return (
    <li>
      <Avatar name={player.name} color={player.color} />
      <span>
        {/* data-value: kutu, içindeki isim kadar genişlesin */}
        <span className="fit" data-value={player.name}>
          <input
            data-t="rename"
            data-v={index}
            size={1}
            aria-label={`${index + 1}. oyuncunun ismi`}
            defaultValue={player.name}
            maxLength={16}
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="done"
            onFocus={(e) => e.target.select()}
            onInput={(e) => (e.currentTarget.parentElement!.dataset.value = e.currentTarget.value)}
            onBlur={(e) => {
              rename(e.target)
              e.target.parentElement!.dataset.value = e.target.value
            }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
        </span>
        {player.score > 0 && <small>{player.score} puan</small>}
      </span>
      <Btn t="remove" v={index} className="x" aria-label={`${player.name} oyuncusunu çıkar`} onClick={onRemove}>
        ✕
      </Btn>
    </li>
  )
}

function Players({ message, onMessage }: { message: string; onMessage(m: string): void }) {
  const { players, addPlayers, removePlayer, resetScores } = useApp()
  const [name, setName] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const n = players.length

  const add = (e: FormEvent) => {
    e.preventDefault()
    input.current?.focus()
    const x = name.trim()
    if (!x) return onMessage('Önce bir isim yazın.')
    if (nameTaken(players, x)) return onMessage(`${x} zaten listede. Karışmasın diye farklı bir isim yazın.`)
    addPlayers([x])
    setName('')
    onMessage('')
  }

  return (
    <section className="panel who">
      <div className="top">
        <h2>Kimler oynuyor?</h2>
        {n > 0 && <b style={{ flex: 'none' }}>{n} kişi</b>}
      </div>
      {n > 0 && (
        <ol className="list">
          {players.map((p, i) => (
            <PlayerRow
              key={p.name}
              index={i}
              onMessage={onMessage}
              onRemove={() => {
                removePlayer(i)
                onMessage('')
              }}
            />
          ))}
        </ol>
      )}
      {n < MAX_PLAYERS ? (
        <form className="addr" onSubmit={add}>
          <input
            ref={input}
            id="new-name"
            maxLength={16}
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="next"
            aria-label="Yeni oyuncunun ismi"
            placeholder={n ? 'Yeni oyuncu ismi' : 'İlk ismi yaz'}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Btn t="add" type="submit" className="pri">
            + Ekle
          </Btn>
        </form>
      ) : (
        <p>Masa dolu, en fazla {MAX_PLAYERS} kişi oynayabilir.</p>
      )}
      {message && (
        <p className="msg" role="status">
          {message}
        </p>
      )}
      {n > 0 ? (
        <p className="hint">İsmi değiştirmek için üstüne dokunup yazın.</p>
      ) : (
        <>
          <p>İsim yazmadan da başlayabilirsiniz:</p>
          <div className="row">
            {[2, 3, 4, 5].map((k) => (
              <Btn
                key={k}
                t="fast"
                v={k}
                onClick={() => {
                  onMessage('')
                  addPlayers([...Array(k).keys()].map((i) => `Oyuncu ${i + 1}`))
                }}
              >
                {k} kişi
              </Btn>
            ))}
          </div>
        </>
      )}
      {players.some((p) => p.score) && (
        <div className="row">
          <ConfirmBtn t="reset" ask="Emin misin? Hepsini sıfırla" onConfirm={resetScores}>
            Puanları sıfırla
          </ConfirmBtn>
        </div>
      )}
    </section>
  )
}

/** Önce oyun seçilir; tek kişilik oyun hemen açılır, diğerlerinde sırada "Kimler oynuyor?" var. */
function OnePhoneHome({ picked, onPick }: { picked: GameMeta | null; onPick(game: GameMeta | null): void }) {
  const { players, go } = useApp()
  const [message, setMessage] = useState('')
  const show = (g: GameMeta | null) => {
    onPick(g)
    setMessage('')
    scrollTo({ top: 0 })
  }

  if (picked) {
    const missing = picked.min - players.length
    return (
      <>
        <Btn t="back" className="ghost" onClick={() => show(null)}>
          ← Oyunlar
        </Btn>
        <h2>{picked.title}</h2>
        <Players message={message} onMessage={setMessage} />
        <Go t="play" disabled={missing > 0} onClick={() => go(picked.id)}>
          {missing > 0 ? `${missing} kişi daha ekleyin` : 'Başla'}
        </Go>
      </>
    )
  }

  return (
    <>
      <h2>Oyun seçin</h2>
      <div className="games">
        {GAMES.map((g) => (
          <GameCard
            key={g.id}
            game={g}
            wide={g.wide}
            note={g.min > 1 ? `En az ${g.min} kişi` : undefined}
            onClick={() => (g.min > 1 ? show(g) : go(g.id))}
          />
        ))}
      </div>
    </>
  )
}

function ManyPhonesHome() {
  const { myName, setMyName, seats, setSeats } = useApp()
  const [message, setMessage] = useState('')
  const [saved, setSaved] = useState(savedRoom)
  const open = (id: OnlineGameId) => {
    if (!myName.trim()) setMessage('Önce ismini yaz.')
    else if (!canHost()) setMessage('Bu tarayıcıda oda açılamıyor. Sayfayı https adresinden açın.')
    else {
      // Seçilen sayı oyuna yetmiyorsa sormadan yükselt.
      setSeats(Math.max(seats, ONLINE_MIN[id]))
      return void createRoom(id)
    }
    scrollTo({ top: 0 })
  }
  return (
    <>
      {saved && (
        <Panel>
          <h3>Açık odan var</h3>
          <p>
            {saved.players.length} kişi, {GAMES.find((g) => g.id === saved.game)?.title}
          </p>
          <div className="row">
            <Btn t="resume" onClick={() => void resumeRoom(saved)}>
              Odaya dön
            </Btn>
            <Btn
              t="forget"
              onClick={() => {
                forgetRoom()
                setSaved(null)
              }}
            >
              Odayı sil
            </Btn>
          </div>
        </Panel>
      )}
      <Panel>
        <h2>Oda aç</h2>
        <label htmlFor="my-name">Senin ismin</label>
        <input
          id="my-name"
          maxLength={16}
          autoComplete="off"
          autoCapitalize="words"
          value={myName}
          onChange={(e) => setMyName(e.target.value)}
        />
        <h3>Kaç kişi oynayacak?</h3>
        <Stepper t="seats" label="Kişi sayısını" value={seats} onStep={(d) => setSeats(clamp(seats + d, 2, MAX_PLAYERS))} />
        <p>Sen dahil. Sonra değiştirebilirsin.</p>
        {message && (
          <p className="msg" role="status">
            {message}
          </p>
        )}
      </Panel>
      <h2>Oyunu seç, oda açılsın</h2>
      <div className="games">
        {GAMES.map((g) => {
          const id = ONLINE_GAMES.find((x) => x === g.id)
          return id && <GameCard key={id} game={g} onClick={() => open(id)} />
        })}
      </div>
      <p>Bomba, Yasak Kelime, Adam Asmaca, Alnımda Ne Var? ve İkili şimdilik tek telefonla oynanıyor.</p>
    </>
  )
}

export function Home() {
  const { mode, setMode } = useApp()
  // Tek telefonda seçilen oyun; seçiliyken yalnızca "Kimler oynuyor?" görünür.
  const [picked, setPicked] = useState<GameMeta | null>(null)
  const players = mode === 'one' && picked
  return (
    <>
      {!players && <Hero />}
      <main>
        {!mode ? (
          <>
            <h2>Nasıl oynayacaksınız?</h2>
            {MODES.map((m) => (
              <Btn key={m.id} t="mode" v={m.id} className="game wide m" onClick={() => setMode(m.id)}>
                <img src={m.icon} alt="" />
                <span>
                  <b>{m.title}</b>
                  {m.desc}
                </span>
              </Btn>
            ))}
          </>
        ) : (
          <>
            <div className="seg" role="group" aria-label="Oyun biçimi" hidden={!!players}>
              {MODES.map((m) => (
                <Btn
                  key={m.id}
                  t="mode"
                  v={m.id}
                  className={cx(mode === m.id && 'on')}
                  aria-pressed={mode === m.id}
                  onClick={() => setMode(m.id)}
                >
                  {m.short}
                </Btn>
              ))}
            </div>
            {mode === 'one' ? <OnePhoneHome picked={picked} onPick={setPicked} /> : <ManyPhonesHome />}
          </>
        )}
      </main>
    </>
  )
}
