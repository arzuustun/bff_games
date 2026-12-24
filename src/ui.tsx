import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { useState } from 'react'
import { KEY_ROWS } from './data'
import { clearGame } from './lib/hooks'
import { cx, type Mark, upper } from './lib/utils'
import { COLORS, useApp } from './store'

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Otomatik testlerin düğmeyi bulduğu ad ve değer */
  t?: string
  v?: string | number
}

export const Btn = ({ t, v, type = 'button', ...rest }: BtnProps) => <button type={type} data-t={t} data-v={v} {...rest} />

export const Go = ({ className, ...rest }: BtnProps) => <Btn className={cx('go', className)} {...rest} />
export const Ghost = ({ className, ...rest }: BtnProps) => <Btn className={cx('ghost', className)} {...rest} />

export function goHome() {
  clearGame()
  useApp.getState().go('home')
}

/** İki dokunuş isteyen düğme: yanlışlıkla çıkmayı ve silmeyi önler */
export function ConfirmBtn({ ask, onConfirm, children, ...rest }: BtnProps & { ask: string; onConfirm(): void }) {
  const [asking, setAsking] = useState(false)
  return (
    <Btn
      {...rest}
      onBlur={() => setAsking(false)}
      onClick={() => {
        if (asking) onConfirm()
        setAsking(!asking)
      }}
    >
      {asking ? ask : children}
    </Btn>
  )
}

export function TopBar({ title, safe }: { title: ReactNode; /** Kaybedilecek bir şey yok, sormadan çık */ safe?: boolean }) {
  return (
    <div className="top">
      <h3>{title}</h3>
      {safe ? (
        <Ghost t="quit" onClick={goHome}>
          Oyundan çık
        </Ghost>
      ) : (
        <ConfirmBtn t="quit" className="ghost" ask="Emin misin? Çık" onConfirm={goHome}>
          Oyundan çık
        </ConfirmBtn>
      )}
    </div>
  )
}

export const Panel = ({ center, className, children }: { center?: boolean; className?: string; children: ReactNode }) => (
  <div className={cx('panel', center && 'center', className)}>{children}</div>
)

export function Avatar({ name, color }: { name: string; color: number }) {
  const [background, text] = COLORS[color % COLORS.length]
  return (
    <span className="av" style={{ background, color: text }}>
      {upper([...name.trim()][0] ?? '?')}
    </span>
  )
}

export const ScoreBoard = ({ title = 'Gecenin puanları', players }: { title?: string; players: { name: string; score: number }[] }) => (
  <Panel>
    <h3>{title}</h3>
    {[...players]
      .sort((a, b) => b.score - a.score)
      .map((p) => (
        <div className="top" key={p.name}>
          <span>{p.name}</span>
          <b>{p.score}</b>
        </div>
      ))}
  </Panel>
)

/** Tur sonu: puanlar, yeni tur ve ana sayfa */
export function RoundEnd({ again, onAgain }: { again: string; onAgain(): void }) {
  const players = useApp((s) => s.players)
  return (
    <>
      <ScoreBoard players={players} />
      <Go t="again" onClick={onAgain}>
        {again}
      </Go>
      <Ghost t="home" onClick={goHome}>
        Diğer oyunlar
      </Ghost>
    </>
  )
}

export const PassPhone = ({ to, note, onReady }: { to: string; note: string; onReady(): void }) => (
  <Panel center>
    <p>Telefonu şu kişiye ver:</p>
    <h2>{to}</h2>
    <p>{note}</p>
    <Go t="ready" onClick={onReady}>
      Benim, göster
    </Go>
  </Panel>
)

/** Tek seçimli düğme grubu */
export function Choices<T extends string | number>(props: {
  t: string
  options: readonly { value: T; label: ReactNode; disabled?: boolean }[]
  value?: T | null
  onPick(value: NoInfer<T>): void
  layout?: 'buy' | 'row' | 'stack'
}) {
  return (
    <div className={props.layout ?? 'buy'}>
      {props.options.map((o) => (
        <Btn
          key={o.value}
          t={props.t}
          v={o.value}
          className={cx(o.value === props.value && 'on')}
          aria-pressed={props.value === undefined ? undefined : o.value === props.value}
          disabled={o.disabled}
          onClick={() => props.onPick(o.value)}
        >
          {o.label}
        </Btn>
      ))}
    </div>
  )
}

export function Stepper({ t, value, label, onStep }: { t: string; value: ReactNode; label: string; onStep(d: number): void }) {
  return (
    <div className="price">
      <Btn t={t} v={-1} aria-label={`${label} azalt`} onClick={() => onStep(-1)}>
        −
      </Btn>
      <div className="big">{value}</div>
      <Btn t={t} v={1} aria-label={`${label} artır`} onClick={() => onStep(1)}>
        +
      </Btn>
    </div>
  )
}

interface KeyboardProps {
  marks?: Record<string, Mark>
  onLetter(c: string): void
  onDelete?(): void
  onEnter?(): void
  /** Denenmiş harfleri kapat (Adam Asmaca) */
  lockUsed?: boolean
}

export const Keyboard = ({ marks = {}, onLetter, onDelete, onEnter, lockUsed }: KeyboardProps) => (
  <div className="kb">
    {KEY_ROWS.map((row, i) => (
      <div key={row}>
        {i === 2 && onDelete && (
          <Btn t="del" className="w" onClick={onDelete}>
            Sil
          </Btn>
        )}
        {[...row].map((c) => (
          <Btn key={c} t="key" v={c} className={marks[c]} disabled={lockUsed && !!marks[c]} onClick={() => onLetter(c)}>
            {c}
          </Btn>
        ))}
        {i === 2 && onEnter && (
          <Btn t="enter" className="w" onClick={onEnter}>
            Gir
          </Btn>
        )}
      </div>
    ))}
  </div>
)

export interface TileRow {
  word: string
  marks?: Mark[]
}

export const Tiles = ({ rows, width }: { rows: TileRow[]; width: number }) => (
  <div className="tiles" style={{ gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))`, maxWidth: width * 56 }}>
    {rows.flatMap((row, r) =>
      [...Array(width).keys()].map((i) => (
        <div key={`${r}-${i}`} className={row.marks?.[i]}>
          {row.word[i]}
        </div>
      )),
    )}
  </div>
)

/** Denenen satırlar, yazılmakta olan satır ve boş satırlar */
export const guessRows = (done: Required<TileRow>[], current: string, total: number): TileRow[] =>
  [...Array(total).keys()].map((i) => done[i] ?? { word: i === done.length ? current : '' })

export const MarkLegend = () => (
  <div className="key">
    <span>
      <i style={{ background: '#17794a' }} />
      Yeri doğru
    </span>
    <span>
      <i style={{ background: '#ffd02e' }} />
      Yeri yanlış
    </span>
    <span>
      <i style={{ background: '#7a4351' }} />
      Kelimede yok
    </span>
  </div>
)
