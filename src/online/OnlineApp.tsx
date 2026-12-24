import { useEffect } from 'react'
import { scrollToTop } from '../lib/utils'
import { JoinScreen, Lobby } from './Lobby'
import { OnlineAuction } from './OnlineAuction'
import { OnlineImposter } from './OnlineImposter'
import { OnlineVampire } from './OnlineVampire'
import { OnlineWord } from './OnlineWord'
import { useRoom } from './room'

const SCREENS = { imposter: OnlineImposter, word: OnlineWord, auction: OnlineAuction, vampire: OnlineVampire }

export function OnlineApp() {
  const view = useRoom((s) => s.view)
  const phase = view?.phase
  useEffect(scrollToTop, [phase])
  if (!view) return <JoinScreen />
  if (view.phase === 'lobby') return <Lobby />
  const Screen = SCREENS[view.game]
  // Her adımda yeni key: yazılmakta olan metin ve açık kart sonraki adıma taşınmaz.
  return <Screen key={view.step} />
}
