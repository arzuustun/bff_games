import { type Draft, produce } from 'immer'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { GameId } from '../games/meta'
import { LETTERS } from '../data'
import { load, store, upper } from './utils'

const GAME_KEY = 'oik:game:2'

/** Oyunun durumunu tutar ve kaydeder; sayfa yenilenirse oyun kaldığı yerden sürer. */
export function useGame<G extends object>(id: GameId, init: () => G) {
  const [state, setState] = useState<G>(() => {
    const saved = load<{ id: GameId; state: G }>(GAME_KEY)
    return saved?.id === id ? saved.state : init()
  })
  const latest = useRef(state)
  const update = useCallback(
    (change: G | ((draft: Draft<G>) => void)) => {
      const next = typeof change === 'function' ? produce(latest.current, change as (d: Draft<G>) => void) : change
      latest.current = next
      store(GAME_KEY, { id, state: next })
      setState(next)
    },
    [id],
  )
  return [state, update] as const
}

export const clearGame = () => store(GAME_KEY, null)

/** Belirli aralıkla yenilenen saat */
export function useNow(interval = 500, onTick?: () => void) {
  const [now, setNow] = useState(Date.now)
  const tick = useRef(onTick)
  useEffect(() => {
    tick.current = onTick
  })
  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now())
      tick.current?.()
    }, interval)
    return () => clearInterval(id)
  }, [interval])
  return now
}

export const secondsLeft = (end: number, now: number) => Math.max(0, Math.ceil((end - now) / 1000))

interface KeyHandlers {
  onLetter?(c: string): void
  onDelete?(): void
  onEnter?(): void
  onSpace?(): void
}

/** Bilgisayar klavyesiyle de yazılabilsin */
export function usePhysicalKeys(handlers: KeyHandlers, active = true) {
  const ref = useRef(handlers)
  useEffect(() => {
    ref.current = handlers
  })
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const onButton = e.target instanceof HTMLButtonElement
      const c = upper(e.key)
      if (e.key === 'Backspace') ref.current.onDelete?.()
      else if (e.key === 'Enter' && !onButton) ref.current.onEnter?.()
      else if (e.key === ' ' && !onButton && ref.current.onSpace) {
        e.preventDefault()
        ref.current.onSpace()
      } else if (c.length === 1 && LETTERS.includes(c)) ref.current.onLetter?.(c)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [active])
}
