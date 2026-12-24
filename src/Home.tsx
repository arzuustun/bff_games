import { type FormEvent, useRef, useState } from 'react'
import hero from './assets/hero.svg'
import manyPhones from './assets/many-phones.svg'
import onePhone from './assets/one-phone.svg'
import { GAMES, type GameMeta, ONLINE_GAMES, ONLINE_MIN, type OnlineGameId } from './games/meta'
import { Snowman } from './games/Snowman'
import { useNow } from './lib/hooks'
import { clamp, cx } from './lib/utils'
import { canHost, createRoom, forgetRoom, resumeRoom, savedRoom } from './online/room'
import { MAX_PLAYERS, type Mode, type Player, nameTaken, useApp } from './store'
import { Avatar, Btn, ConfirmBtn, Panel, Stepper } from './ui'

function Countdown() {
  const now = new Date(useNow())
  if (now.getMonth() === 0 && now.getDate() === 1) return <>Mutlu yıllar!</>
  const year = now.getFullYear() + 1
  const s = Math.floor((new Date(year, 0, 1).getTime() - now.getTime()) / 1000)
  const two = (n: number) => String(n).padStart(2, '0')
  return (
    <>
      {year} yılına {Math.floor(s / 86400)} gün {two(Math.floor(s / 3600) % 24)}:{two(Math.floor(s / 60) % 60)}:{two(s % 60)}
    </>
  )
}

const Hero = () => (
  <header id="hero">
    <img src={hero} alt="" />
    <div>
      <h1>On İkiye Kala</h1>
      <p>
        <Countdown />
      </p>
    </div>
  </header>
)

const MODES: { id: Mode; title: string; short: string; desc: string; icon: string }[] = [
  { id: 'one', title: 'Tek telefon', short: 'Tek telefon', desc: 'Telefon elden ele dolaşır. Yedi oyunun hepsi var.', icon: onePhone },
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

function EditPlayer({
  index,
  onIndex,
  onDone,
  onRemoved,
}: {
  index: number
  onIndex(i: number): void
  onDone(): void
  onRemoved(p: Player, at: number): void
}) {
  const { players, renamePlayer, movePlayer, removePlayer } = useApp()
  const player = players[index]
  const [name, setName] = useState(player.name)
  const [error, setError] = useState('')
  const save = (e: FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('İsim boş olamaz.')
    if (nameTaken(players, n, index)) return setError(`${n} zaten listede.`)
    renamePlayer(index, n)
    onDone()
  }
  const move = (d: number) => {
    movePlayer(index, index + d)
    onIndex(index + d)
  }
  return (
    <form className="edit" onSubmit={save}>
      <label htmlFor="edit-name">İsmi değiştir</label>
      <div className="addr">
        <input
          id="edit-name"
          maxLength={16}
          autoComplete="off"
          enterKeyHint="done"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Btn t="save" type="submit" className="pri">
          Kaydet
        </Btn>
      </div>
      {error && (
        <p className="msg" role="status">
          {error}
        </p>
      )}
      <div className="row">
        <Btn t="move" v={-1} disabled={index === 0} onClick={() => move(-1)}>
          ← Öne
        </Btn>
        <Btn t="move" v={1} disabled={index === players.length - 1} onClick={() => move(1)}>
          Arkaya →
        </Btn>
        <Btn
          t="remove"
          onClick={() => {
            removePlayer(index)
            onRemoved(player, index)
          }}
        >
          Çıkar
        </Btn>
      </div>
    </form>
  )
}

function Players({ message, onMessage }: { message: string; onMessage(m: string): void }) {
  const { players, addPlayers, insertPlayer, resetScores } = useApp()
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<number | null>(null)
  const [removed, setRemoved] = useState<{ player: Player; at: number } | null>(null)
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
    setRemoved(null)
    onMessage('')
  }

  return (
    <section className="panel who">
      <div className="top">
        <h2>Kimler oynuyor?</h2>
        {n > 0 && <b style={{ flex: 'none' }}>{n} kişi</b>}
      </div>
      {n > 0 && (
        <div className="chips">
          {players.map((p, i) => (
            <Btn
              key={p.name}
              t="edit"
              v={i}
              className={cx(editing === i && 'on')}
              aria-expanded={editing === i}
              aria-label={`${p.name}, ${p.score} puan, düzenle`}
              onClick={() => setEditing(editing === i ? null : i)}
            >
              <Avatar name={p.name} color={p.color} />
              <span>
                {p.name}
                <small>{p.score} puan</small>
              </span>
            </Btn>
          ))}
        </div>
      )}
      {editing != null && players[editing] ? (
        <EditPlayer
          key={players[editing].name}
          index={editing}
          onIndex={setEditing}
          onDone={() => setEditing(null)}
          onRemoved={(player, at) => {
            setEditing(null)
            setRemoved({ player, at })
          }}
        />
      ) : n < MAX_PLAYERS ? (
        <form className="addr" onSubmit={add}>
          <input
            ref={input}
            id="new-name"
            maxLength={16}
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="next"
            aria-label="Oyuncu adı"
            placeholder={n ? 'Sıradaki isim' : 'İlk ismi yaz'}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Btn t="add" type="submit" className="pri">
            Ekle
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
      {removed && (
        <div className="top">
          <span>{removed.player.name} çıkarıldı</span>
          <Btn
            t="restore"
            onClick={() => {
              if (n < MAX_PLAYERS && !nameTaken(players, removed.player.name)) insertPlayer(removed.player, removed.at)
              setRemoved(null)
            }}
          >
            Geri al
          </Btn>
        </div>
      )}
      {n > 0 ? (
        <p>Masadaki oturma sırasıyla ekleyin. Düzenlemek için isme dokunun.</p>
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

function OnePhoneHome() {
  const { players, go } = useApp()
  const [message, setMessage] = useState('')
  const open = (g: GameMeta) => {
    const missing = g.min - players.length
    if (missing <= 0) return go(g.id)
    setMessage(`${g.title} için ${missing} kişi daha ekleyin.`)
    scrollTo({ top: 0 })
  }
  return (
    <>
      <Players message={message} onMessage={setMessage} />
      <h2>Oyun seçin</h2>
      <div className="games">
        {GAMES.map((g) => (
          <GameCard
            key={g.id}
            game={g}
            wide={g.wide}
            note={players.length < g.min ? `En az ${g.min} kişi` : undefined}
            onClick={() => open(g)}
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
  const open = (id: OnlineGameId, title: string) => {
    if (!myName.trim()) setMessage('Önce ismini yaz.')
    else if (seats < ONLINE_MIN[id]) setMessage(`${title} için en az ${ONLINE_MIN[id]} kişi seçin.`)
    else if (!canHost()) setMessage('Bu tarayıcıda oda açılamıyor. Sayfayı https adresinden açın.')
    else return void createRoom(id)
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
          return id && <GameCard key={id} game={g} wide={id === 'word'} onClick={() => open(id, g.title)} />
        })}
      </div>
      <p>Bomba, Yasak Kelime, Adam Asmaca ve İkili şimdilik tek telefonla oynanıyor.</p>
    </>
  )
}

export function Home() {
  const { mode, setMode } = useApp()
  return (
    <>
      <Hero />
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
            <div className="seg" role="group" aria-label="Oyun biçimi">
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
            {mode === 'one' ? <OnePhoneHome /> : <ManyPhonesHome />}
          </>
        )}
      </main>
    </>
  )
}
