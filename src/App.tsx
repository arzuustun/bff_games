import { type ComponentType, useEffect } from 'react'
import { Home } from './Home'
import Auction from './games/Auction'
import Bomb from './games/Bomb'
import Duo from './games/Duo'
import Forehead from './games/Forehead'
import Hangman from './games/Hangman'
import Imposter from './games/Imposter'
import Taboo from './games/Taboo'
import Vampire from './games/Vampire'
import WordPuzzle from './games/WordPuzzle'
import { type GameId, gameById } from './games/meta'
import { OnlineApp } from './online/OnlineApp'
import { useRoom } from './online/room'
import { scrollToTop } from './lib/utils'
import { useApp } from './store'

const SCREENS: Record<GameId, ComponentType> = {
  auction: Auction,
  imposter: Imposter,
  word: WordPuzzle,
  hangman: Hangman,
  bomb: Bomb,
  taboo: Taboo,
  duo: Duo,
  forehead: Forehead,
  vampire: Vampire,
}

export function App() {
  const screen = useApp((s) => s.screen)
  const online = useRoom((s) => s.role !== null)
  const onlineGame = useRoom((s) => s.view?.game ?? s.info?.game)
  const game = online ? onlineGame : screen === 'home' ? undefined : screen

  useEffect(() => {
    document.body.className = game ? gameById(game).theme : ''
  }, [game])
  useEffect(scrollToTop, [screen, online])

  if (online)
    return (
      <main>
        <OnlineApp />
      </main>
    )
  if (screen === 'home') return <Home />
  const Screen = SCREENS[screen]
  return (
    <main>
      <Screen />
    </main>
  )
}
